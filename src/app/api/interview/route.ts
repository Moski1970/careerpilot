import type Anthropic from "@anthropic-ai/sdk";
import { checkAccess } from "@/lib/access";
import { INTERVIEW_SYSTEM } from "@/lib/prompts";
import { streamText, errorResponse } from "@/lib/ai";
import type { ChatTurn } from "@/lib/conversation";
import type { Profile } from "@/lib/schemas";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { turns, profile, role } = (await request.json()) as { turns: ChatTurn[]; profile: Profile; role: string };
    const opener = `I'd like to practise for an interview for this role: ${String(role).slice(0, 200)}.\n\nAbout me:\n<document>\n${JSON.stringify(profile, null, 1)}\n</document>\n\nPlease start the practice interview.`;
    const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: opener }];
    for (const t of (turns ?? []).slice(-30)) {
      if ((t.role !== "user" && t.role !== "assistant") || !t.text?.trim()) continue;
      const last = messages[messages.length - 1];
      if (last.role === t.role) last.content = `${last.content as string}\n\n${t.text.slice(0, 4000)}`;
      else messages.push({ role: t.role, content: t.text.slice(0, 4000) });
    }
    const stream = streamText({ task: "interview_practice", system: INTERVIEW_SYSTEM, messages, maxTokens: 1500 });
    return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
