import { z } from "zod";

// ---------- Strengths profile ----------
export const ProfileSchema = z.object({
  first_name: z.string().describe("The person's first name if they gave it, otherwise an empty string"),
  age_group: z.enum(["16-18", "19-24", "25+", "not given"]).describe("Only if they said it"),
  summary: z.string().describe("Two or three warm sentences in second person summarising who they are at work"),
  strengths: z
    .array(
      z.object({
        name: z.string().describe("A short strength name, e.g. 'Keeping calm under pressure'"),
        evidence: z.string().describe("The real example from the conversation or CV that proves it, in second person"),
      }),
    )
    .describe("3 to 6 strengths, each backed by something the person actually said or their CV shows"),
  motivators: z.array(z.string()).describe("What drives them, in their own terms, 2 to 5 items"),
  enjoyed: z.array(z.string()).describe("Tasks or settings they enjoyed"),
  drained_by: z.array(z.string()).describe("Tasks or settings that drained them"),
  experience: z
    .array(z.object({ role: z.string(), where: z.string(), when: z.string() }))
    .describe("Jobs, volunteering or caring roles they mentioned. Empty strings when unknown. Never invent dates"),
  qualifications: z.array(z.string()).describe("Qualifications, licences and cards they have. Never invent any"),
  practical: z.object({
    hours: z.string().describe("Preferred hours or shift pattern, or 'Not discussed'"),
    travel: z.string().describe("How far and how they can travel, or 'Not discussed'"),
    environment: z.string().describe("Preferred work environment, or 'Not discussed'"),
    other: z.string().describe("Other practical needs such as caring responsibilities, or 'None mentioned'"),
  }),
  deal_breakers: z.array(z.string()),
  fist_bump: z.string().describe("One short, specific, encouraging line about something real they have done"),
});
export type Profile = z.infer<typeof ProfileSchema>;

// ---------- Career options ----------
export const OptionsSchema = z.object({
  intro: z.string().describe("One or two encouraging sentences introducing the options"),
  options: z
    .array(
      z.object({
        title: z.string().describe("UK job title"),
        why_it_fits: z.string().describe("Why this suits them, pointing to their strengths and motivators"),
        typical_day: z.string().describe("Two sentences on what a typical day looks like"),
        pay_guide: z.string().describe("Approximate typical UK pay range, labelled approximate"),
        entry_routes: z.string().describe("How people usually get into this job in the UK"),
        distance: z.enum(["ready now", "a few months", "a year or more"]),
        gaps: z.array(z.string()).describe("What they would need to gain, honestly"),
        watch_out: z.string().describe("An honest reason it might not suit them, or an empty string"),
      }),
    )
    .describe("3 to 5 options"),
});
export type Options = z.infer<typeof OptionsSchema>;
export type CareerOption = Options["options"][number];

// ---------- Pathway plan (step 1: what is needed) ----------
export const PlanSchema = z.object({
  goal: z.string().describe("The goal in one sentence, e.g. 'Become a Level 3 teaching assistant within 12 months'"),
  encouragement: z.string().describe("Two warm, honest sentences: what they already have going for them"),
  steps: z
    .array(
      z.object({
        title: z.string(),
        kind: z.enum(["course", "card_or_check", "experience", "skill", "cv", "apply"]),
        why: z.string().describe("Why this step matters for the goal, in plain English"),
        how: z.string().describe("Practical advice on how to do it"),
        course_search: z
          .array(z.string())
          .describe(
            "Only for kind=course: 1 to 3 short search phrases for UK course listings, e.g. 'teaching assistant level 3'. Empty otherwise",
          ),
        target_weeks: z.number().int().describe("Suggested weeks from now to complete this step"),
      }),
    )
    .describe("4 to 8 steps in order"),
});
export type Plan = z.infer<typeof PlanSchema>;

// ---------- Pathway plan (step 2: pick courses from real candidates) ----------
export const PickSchema = z.object({
  picks: z.array(
    z.object({
      step_index: z.number().int(),
      choices: z
        .array(
          z.object({
            course_run_id: z.string().describe("Must be an id from the candidate list"),
            reason: z.string().describe("One sentence on why this course suits this person"),
          }),
        )
        .describe("Up to 3 best courses for this step, best first. Empty if none fit"),
      no_match_advice: z.string().describe("If none fit, what to do instead (e.g. ask the National Careers Service). Otherwise empty"),
    }),
  ),
});

// ---------- Enquiry email ----------
export const EmailSchema = z.object({
  subject: z.string(),
  body: z.string(),
});
export type Email = z.infer<typeof EmailSchema>;

// ---------- Course shown to the user ----------
export type CourseCard = {
  course_run_id: string;
  course_name: string;
  provider: string;
  reason: string;
  where: string;
  distance_km: number | null;
  delivery: string;
  schedule: string;
  start: string;
  end: string;
  duration: string;
  enrol: string;
  cost: string;
  funding: string[];
  entry_requirements: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  course_url: string | null;
};

export type PathwayStep = Plan["steps"][number] & {
  courses: CourseCard[];
  no_match_advice?: string;
};

export type Pathway = {
  goal: string;
  encouragement: string;
  steps: PathwayStep[];
  location_label: string;
  data_month: string;
};

// ---------- Apply now: roles they could go for today ----------
export const RolesSchema = z.object({
  intro: z.string().describe("One or two warm, honest sentences about why they are ready to apply now"),
  roles: z
    .array(
      z.object({
        title: z.string().describe("A UK job title as it appears in adverts"),
        type: z.enum(["job", "apprenticeship", "internship"]),
        why_you_fit: z.string().describe("Why they could apply now, pointing at real experience"),
        transferable: z
          .array(
            z.object({
              skill: z.string().describe("A skill the employer will want"),
              proof: z.string().describe("The real thing they did that shows it, in second person"),
            }),
          )
          .describe("2 to 4 transferable skills with proof"),
        honest_gap: z.string().describe("Anything they may lack and how to handle it in an application, or an empty string"),
        search_terms: z.string().describe("2 or 3 job-title words to type into a job site, e.g. 'medical receptionist'. No place names"),
      }),
    )
    .describe("3 to 5 roles they could realistically apply for now"),
});
export type Roles = z.infer<typeof RolesSchema>;

// ---------- Apply now: CV tailored to those roles ----------
export const CvSchema = z.object({
  headline: z.string().describe("A short line under their name, e.g. 'Organised, calm medical receptionist'"),
  profile: z.string().describe("A 3 or 4 sentence personal statement in first person, aimed at the target roles"),
  key_skills: z.array(z.string()).describe("5 to 8 skills, each backed by their real experience"),
  experience: z
    .array(
      z.object({
        role: z.string(),
        where: z.string().describe("Employer or setting. '[Employer name]' if not known"),
        when: z.string().describe("Dates if known, otherwise '[add dates]'. Never invent dates"),
        bullets: z.array(z.string()).describe("2 to 5 achievement-focused bullets using only real facts"),
      }),
    )
    .describe("Most recent first. Include caring or volunteering if relevant"),
  qualifications: z.array(z.string()).describe("Only qualifications they actually have"),
  extras: z.array(z.string()).describe("Short lines such as driving licence, DBS or interests, only if real"),
  tips: z.array(z.string()).describe("2 to 4 short tips on how to adapt this CV for each advert, including any [placeholders] they must fill in"),
});
export type Cv = z.infer<typeof CvSchema>;
