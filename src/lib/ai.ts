import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { db } from "./supabase";

// Models agreed in the product plan: Sonnet for coaching, Haiku for simple drafting.
export const COACH_MODEL = "claude-sonnet-5-5";
export const QUICK_MODEL = "claude-haiku-5-5";

// USD per million tokens (platform.claude.com pricing, December 2026).
const PRICES: Record<string, { in: number; out: number; read: number; write: number }> = {
  "claude-sonnet-5-5": { in: 2, out: 10, read: 0.1, write: 2.5 },
  "claude-sonnet-5": { in: 2, out: 10, read: 0.2, write: 2.5 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
};

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

let client: Anthropic | null = null;
export function anthropic(): Anthropic {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY
  return client;
}

type Usage = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
};

// Logs token use and estimated cost only. No conversation content is stored.
export async function logRun(task: string, model: string, usage: Usage | null, ok = true) {
  try {
    const p = PRICES[model] ?? PRICES[COACH_MODEL];
    const u = usage ?? {};
    const cost =
      ((u.input_tokens ?? 0) * p.in +
        (u.output_tokens ?? 0) * p.out +
        (u.cache_read_input_tokens ?? 0) * p.read +
        (u.cache_creation_input_tokens ?? 0) * p.write) /
      1_000_000;
    if (!process.env.SUPABASE_SECRET_KEY) {
      console.log(`[ai] ${task} ${model} $${cost.toFixed(4)}`, u);
      return;
    }
    await db().from("ai_runs").insert({
      task,
      model,
      input_tokens: u.input_tokens ?? null,
      output_tokens: u.output_tokens ?? null,
      cache_read_tokens: u.cache_read_input_tokens ?? null,
      cache_write_tokens: u.cache_creation_input_tokens ?? null,
      est_cost_usd: cost,
      ok,
    });
  } catch (e) {
    console.error("logRun failed", e);
  }
}

export class CoachRefusal extends Error {}

// One structured call: returns data validated against the zod schema.
export async function structured<T extends z.ZodType>(opts: {
  task: string;
  schema: T;
  system: string;
  messages: Anthropic.Beta.Messages.BetaMessageParam[];
  model?: string;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}): Promise<z.infer<T>> {
  const model = opts.model ?? COACH_MODEL;
  const isSonnet = model.startsWith("claude-sonnet-5-5");
  const response = await anthropic().beta.messages.parse({
    model,
    max_tokens: opts.maxTokens ?? 16000,
    system: opts.system,
    messages: opts.messages,
    cache_control: { type: "ephemeral" },
    output_config: {
      effort: opts.effort ?? "medium",
      format: betaZodOutputFormat(opts.schema),
    },
    ...(isSonnet ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
  });
  await logRun(opts.task, response.model ?? model, response.usage, response.stop_reason !== "refusal");
  if (response.stop_reason === "refusal") throw new CoachRefusal("The coach could not help with that request.");
  if (!response.parsed_output) throw new Error(`${opts.task}: the reply did not match the expected format`);
  return response.parsed_output as z.infer<T>;
}

// Streams plain text for the coaching conversation.
export function streamText(opts: {
  task: string;
  system: string;
  messages: Anthropic.Beta.Messages.BetaMessageParam[];
  maxTokens?: number;
}): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      try {
        const stream = anthropic().beta.messages.stream({
          model: COACH_MODEL,
          max_tokens: opts.maxTokens ?? 4000,
          system: opts.system,
          messages: opts.messages,
          cache_control: { type: "ephemeral" },
          output_config: { effort: "low" },
          betas: [FALLBACK_BETA],
          fallbacks: "default",
        });
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        await logRun(opts.task, final.model ?? COACH_MODEL, final.usage, final.stop_reason !== "refusal");
        if (final.stop_reason === "refusal") {
          controller.enqueue(
            encoder.encode("\n\nSorry, I can't help with that one. Shall we get back to your career plans?"),
          );
        }
        controller.close();
      } catch (e) {
        console.error("stream failed", e);
        controller.enqueue(encoder.encode("\n\n[Something went wrong on my side. Please try sending that again.]"));
        controller.close();
      }
    },
  });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof CoachRefusal) return Response.json({ error: e.message }, { status: 422 });
  if (e instanceof Anthropic.RateLimitError)
    return Response.json({ error: "CareerPilot is busy. Please try again in a minute." }, { status: 429 });
  if (e instanceof Anthropic.APIError) {
    console.error("Anthropic API error", e.status, e.message);
    return Response.json({ error: "The AI service had a problem. Please try again." }, { status: 502 });
  }
  console.error(e);
  // Test version: a short technical note helps us fix problems testers report.
  const note = e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 160) : "unknown";
  return Response.json({ error: `Something went wrong. Please try again. (${note})` }, { status: 500 });
}
