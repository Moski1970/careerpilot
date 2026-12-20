import { checkAccess } from "@/lib/access";
import { PLAN_SYSTEM, PICK_SYSTEM } from "@/lib/prompts";
import { structured, errorResponse } from "@/lib/ai";
import { PlanSchema, PickSchema, type CareerOption, type Pathway, type Profile } from "@/lib/schemas";
import { locate, searchCourses, candidateLine, toCards, type Candidate } from "@/lib/courses";
import { db } from "@/lib/supabase";

export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = checkAccess(request);
  if (denied) return denied;
  try {
    const { profile, option, location, radiusKm } = (await request.json()) as {
      profile: Profile;
      option: CareerOption;
      location: string;
      radiusKm?: number;
    };
    const radius = Math.min(Math.max(radiusKm ?? 20, 2), 80);
    const place = await locate(location ?? "");
    if (!place)
      return Response.json(
        { error: "I couldn't find that place. Try a postcode (like BL1 1AA) or a town name." },
        { status: 400 },
      );

    const about = `<document>\nMy profile:\n${JSON.stringify(profile, null, 1)}\n\nMy chosen goal:\n${JSON.stringify(option, null, 1)}\n\nI live near ${place.label} and can travel about ${radius} km.\n</document>`;

    // 1. What steps are needed.
    const plan = await structured({
      task: "pathway_plan",
      schema: PlanSchema,
      system: PLAN_SYSTEM,
      messages: [{ role: "user", content: `${about}\n\nPlease build my pathway to this goal.` }],
      effort: "medium",
    });

    // 2. Real courses for each course step, from the National Careers Service data.
    const candidatesByStep = new Map<number, Candidate[]>();
    await Promise.all(
      plan.steps.map(async (step, i) => {
        if (step.kind !== "course" || step.course_search.length === 0) return;
        candidatesByStep.set(i, await searchCourses(step.course_search, place, radius, 15));
      }),
    );

    // 3. The coach picks the best fits, only from real candidates.
    let picks: Array<{ step_index: number; choices: Array<{ course_run_id: string; reason: string }>; no_match_advice: string }> = [];
    if (candidatesByStep.size > 0) {
      const lists = [...candidatesByStep.entries()]
        .map(([i, cands]) => {
          const step = plan.steps[i];
          const body = cands.length ? cands.map(candidateLine).join("\n") : "(no courses found)";
          return `<step index="${i}" title="${step.title}">\n${body}\n</step>`;
        })
        .join("\n\n");
      const result = await structured({
        task: "pathway_pick",
        schema: PickSchema,
        system: PICK_SYSTEM,
        messages: [
          {
            role: "user",
            content: `${about}\n\nCandidate courses from the National Careers Service directory:\n<document>\n${lists}\n</document>\n\nPlease choose the best courses for each step.`,
          },
        ],
        effort: "low",
      });
      picks = result.picks;
    }

    const steps = await Promise.all(
      plan.steps.map(async (step, i) => {
        const cands = candidatesByStep.get(i);
        if (!cands) return { ...step, courses: [] };
        const pick = picks.find((p) => p.step_index === i);
        const allowed = (pick?.choices ?? []).filter((c) => cands.some((x) => x.course_run_id === c.course_run_id)).slice(0, 3);
        const courses = await toCards(allowed, cands);
        return {
          ...step,
          courses,
          no_match_advice:
            courses.length === 0
              ? pick?.no_match_advice ||
                "I couldn't find a good match nearby. The National Careers Service (0800 100 900) can help you find one."
              : undefined,
        };
      }),
    );

    const { data: batchRow } = await db().from("courses").select("import_batch").limit(1).maybeSingle();
    const pathway: Pathway = {
      goal: plan.goal,
      encouragement: plan.encouragement,
      steps,
      location_label: place.label + (place.country && place.country !== "England" ? ` (${place.country})` : ""),
      data_month: batchRow?.import_batch ?? "",
    };
    return Response.json({ pathway, outsideEngland: place.country !== "England" });
  } catch (e) {
    return errorResponse(e);
  }
}
