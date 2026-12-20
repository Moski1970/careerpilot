import { checkAccess } from "@/lib/access";
import { EMAIL_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse, QUICK_MODEL } from "@/lib/ai";
import { EmailSchema, type CourseCard, type Profile } from "@/lib/schemas";

export const maxDuration = 60;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { profile, goal, course } = (await request.json()) as { profile: Profile; goal: string; course: CourseCard };
    const about = {
      first_name: profile.first_name,
      summary: profile.summary,
      strengths: profile.strengths.map((s) => s.name),
      practical: profile.practical,
      goal,
    };
    const email = await structured({
      task: "enquiry_email",
      schema: EmailSchema,
      system: EMAIL_SYSTEM,
      model: QUICK_MODEL,
      effort: "low",
      maxTokens: 4000,
      messages: [
        {
          role: "user",
          content: `About me:\n<document>${JSON.stringify(about)}</document>\n\nThe course:\n<document>${JSON.stringify({
            course: course.course_name,
            provider: course.provider,
            start: course.start,
            end: course.end,
            length: course.duration,
            schedule: course.schedule,
            cost: course.cost,
            where: course.where,
          })}</document>\n\nPlease draft my enquiry email.`,
        },
      ],
    });
    return Response.json({ email });
  } catch (e) {
    return errorResponse(e);
  }
}
