import { checkAccess } from "@/lib/access";
import { CV_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse } from "@/lib/ai";
import { CvSchema, type Profile } from "@/lib/schemas";

export const maxDuration = 180;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { profile, cvText, targets } = (await request.json()) as { profile: Profile; cvText?: string; targets: string[] };
    const cv = cvText?.trim() ? `My current CV:\n<cv>\n${cvText.slice(0, 20000)}\n</cv>\n\n` : "I don't have a CV yet.\n\n";
    const result = await structured({
      task: "cv_write",
      schema: CvSchema,
      system: CV_SYSTEM,
      messages: [
        {
          role: "user",
          content: `${cv}My strengths profile:\n<document>\n${JSON.stringify(profile, null, 1)}\n</document>\n\nRoles I'm applying for: ${(targets ?? []).slice(0, 5).join(", ")}.\n\nPlease write my CV for these roles.`,
        },
      ],
      effort: "medium",
    });
    return Response.json({ cv: result });
  } catch (e) {
    return errorResponse(e);
  }
}
