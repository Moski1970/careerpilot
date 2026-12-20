import { checkAccess } from "@/lib/access";
import { PROFILE_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse } from "@/lib/ai";
import { ProfileSchema } from "@/lib/schemas";
import { transcript, type ChatTurn } from "@/lib/conversation";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { turns, cvText } = (await request.json()) as { turns: ChatTurn[]; cvText?: string };
    const profile = await structured({
      task: "strengths_profile",
      schema: ProfileSchema,
      system: PROFILE_SYSTEM,
      messages: [{ role: "user", content: `Here is our conversation.\n\n${transcript(turns, cvText)}\n\nBuild my strengths profile.` }],
      effort: "medium",
    });
    return Response.json({ profile });
  } catch (e) {
    return errorResponse(e);
  }
}
