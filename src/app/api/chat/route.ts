import type Anthropic from "@anthropic-ai/sdk";
import { checkAccess } from "@/lib/access";
import { DISCOVERY_SYSTEM } from "@/lib/prompts";
import { streamText, errorResponse } from "@/lib/ai";
import { buildConversation, type ChatTurn } from "@/lib/conversation";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { turns, cvText } = (await request.json()) as { turns: ChatTurn[]; cvText?: string };
    const messages: Anthropic.Beta.Messages.BetaMessageParam[] = buildConversation(turns, cvText);
    const stream = streamText({ task: "discovery_chat", system: DISCOVERY_SYSTEM, messages, maxTokens: 1500 });
    return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
