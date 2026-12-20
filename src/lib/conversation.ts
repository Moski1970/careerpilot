import type Anthropic from "@anthropic-ai/sdk";

export type ChatTurn = { role: "user" | "assistant"; text: string };

const MAX_TURNS = 60;
const MAX_CV_CHARS = 20000;

// Builds the message list for the coach. The CV (if any) goes in the first user message,
// wrapped in tags so the coach treats it as information, not instructions.
export function buildConversation(turns: ChatTurn[], cvText?: string): Anthropic.Beta.Messages.BetaMessageParam[] {
  const clean = (turns ?? [])
    .slice(-MAX_TURNS)
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.text === "string" && t.text.trim())
    .map((t) => ({ role: t.role, text: t.text.slice(0, 4000) }));
  const opener = cvText?.trim()
    ? `Hi. I've uploaded my CV so you don't have to ask me everything.\n<cv>\n${cvText.slice(0, MAX_CV_CHARS)}\n</cv>`
    : "Hi, I'd like some help working out my next career step.";
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: opener }];
  for (const t of clean) {
    const last = messages[messages.length - 1];
    if (last.role === t.role) {
      last.content = `${last.content as string}\n\n${t.text}`;
    } else {
      messages.push({ role: t.role, content: t.text });
    }
  }
  return messages;
}

// A plain transcript for the profile step.
export function transcript(turns: ChatTurn[], cvText?: string): string {
  const lines = (turns ?? []).map((t) => `${t.role === "user" ? "Person" : "CareerPilot"}: ${t.text.replace(/\[\[READY\]\]/g, "").trim()}`);
  const cv = cvText?.trim() ? `<cv>\n${cvText.slice(0, MAX_CV_CHARS)}\n</cv>\n\n` : "";
  return `${cv}<document>\n${lines.join("\n\n")}\n</document>`;
}
