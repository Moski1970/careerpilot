# CareerPilot

Your career. Your direction.

CareerPilot is a personal career adviser for people in England. It gets to know the person (strengths, motivation,
what they enjoy, practical needs), suggests careers that fit, and builds a step-by-step pathway with real courses,
funding notes, provider contact details and draft enquiry emails.

This is **Stage 0**: a web test of the core coaching journey. No accounts; progress is saved in the tester's browser.

## How it works

| Part | Where |
| --- | --- |
| Get-to-know-you chat (streams) | `src/app/api/chat`, prompt in `src/lib/prompts.ts` |
| CV reading (PDF/DOCX, not stored) | `src/app/api/cv` |
| Strengths profile, career options | `src/app/api/profile`, `src/app/api/options` |
| Pathway: plan, real course search, course picks | `src/app/api/pathway`, `src/lib/courses.ts` |
| Enquiry email drafts | `src/app/api/email` |
| Screens | `src/components/` |
| Database schema and course search function | `supabase/migrations/0001_stage0.sql` |
| Monthly course import | `scripts/import-courses.mjs`, `.github/workflows/import-courses.yml` |

AI: Claude Sonnet 5.5 for coaching, Claude Haiku 5.5 for email drafts, through the Anthropic API. Every AI call logs
tokens and estimated cost (no conversation content) in the `ai_runs` table.

Course data: [National Careers Service course directory](https://www.gov.uk/government/publications/national-careers-service-course-directory),
Open Government Licence. Place lookup: [postcodes.io](https://postcodes.io).

## Setup

1. In Supabase, open the SQL editor and run `supabase/migrations/0001_stage0.sql`.
2. In GitHub, add repository secrets `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, then run the **Import course data**
   workflow from the Actions tab.
3. In Vercel, import this repository and set the environment variables in `.env.example`.

Local development: copy `.env.example` to `.env.local`, fill it in, then `npm install` and `npm run dev`.
