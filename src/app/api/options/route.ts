import { checkAccess } from "@/lib/access";
import { OPTIONS_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse } from "@/lib/ai";
import { OptionsSchema, type Profile } from "@/lib/schemas";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { profile, exclude, steer } = (await request.json()) as { profile: Profile; exclude?: string[]; steer?: string };
    const extra = [
      exclude?.length ? `I've already seen these, please suggest different ones: ${exclude.join(", ")}.` : "",
      steer?.trim() ? `<document>What I'd like you to consider: ${steer.slice(0, 500)}</document>` : "",
    ]
      .filter(Boolean)
      .join("\n");
    const options = await structured({
      task: "career_options",
      schema: OptionsSchema,
      system: OPTIONS_SYSTEM,
      messages: [
        {
          role: "user",
          content: `This is my confirmed strengths profile:\n<document>\n${JSON.stringify(profile, null, 1)}\n</document>\n\nWhat careers would suit me?${extra ? `\n${extra}` : ""}`,
        },
      ],
      effort: "medium",
    });
    return Response.json({ options });
  } catch (e) {
    return errorResponse(e);
  }
}
