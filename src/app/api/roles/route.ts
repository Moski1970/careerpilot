import { checkAccess } from "@/lib/access";
import { ROLES_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse } from "@/lib/ai";
import { RolesSchema, type CareerOption, type Profile } from "@/lib/schemas";

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { profile, option } = (await request.json()) as { profile: Profile; option: CareerOption };
    const roles = await structured({
      task: "apply_roles",
      schema: RolesSchema,
      system: ROLES_SYSTEM,
      messages: [
        {
          role: "user",
          content: `My strengths profile:\n<document>\n${JSON.stringify(profile, null, 1)}\n</document>\n\nThe direction I chose:\n<document>${JSON.stringify(option)}</document>\n\nWhich jobs could I apply for now?`,
        },
      ],
      effort: "medium",
    });
    return Response.json({ roles });
  } catch (e) {
    return errorResponse(e);
  }
}
