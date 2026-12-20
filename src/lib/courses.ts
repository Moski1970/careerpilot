import "server-only";
import { db } from "./supabase";
import type { CourseCard } from "./schemas";

export type Place = { lat: number; lng: number; label: string; country: string };

// postcodes.io is a free, open UK postcode and place lookup (no key needed).
export async function locate(input: string): Promise<Place | null> {
  const q = input.trim();
  if (!q) return null;
  const compact = q.replace(/\s+/g, "").toUpperCase();
  const looksLikePostcode = /^[A-Z]{1,2}\d[A-Z\d]?(\d[A-Z]{2})?$/.test(compact);
  try {
    if (looksLikePostcode) {
      const full = compact.length >= 5;
      if (full) {
        const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(compact)}`);
        if (res.ok) {
          const r = (await res.json()).result;
          if (r?.latitude)
            return {
              lat: r.latitude,
              lng: r.longitude,
              label: `${r.postcode}, ${r.admin_district ?? ""}`.replace(/, $/, ""),
              country: r.country ?? "England",
            };
        }
      }
      // A mistyped or brand-new full postcode still tells us the area (e.g. BL3).
      const outcode = full ? compact.slice(0, -3) : compact;
      const res = await fetch(`https://api.postcodes.io/outcodes/${encodeURIComponent(outcode)}`);
      if (res.ok) {
        const r = (await res.json()).result;
        if (r?.latitude) {
          const district = Array.isArray(r.admin_district) ? r.admin_district[0] : r.admin_district;
          const country = Array.isArray(r.country) ? r.country[0] : r.country;
          return { lat: r.latitude, lng: r.longitude, label: `${r.outcode}${district ? `, ${district}` : ""}`, country: country ?? "England" };
        }
      }
    }
    const res = await fetch(`https://api.postcodes.io/places?q=${encodeURIComponent(q)}&limit=5`);
    if (res.ok) {
      const results: Array<Record<string, string | number>> = (await res.json()).result ?? [];
      const best =
        results.find((p) => String(p.local_type).match(/City|Town/)) ??
        results.find((p) => String(p.local_type).match(/Village|Suburban|Hamlet/)) ??
        results[0];
      if (best)
        return {
          lat: Number(best.latitude),
          lng: Number(best.longitude),
          label: `${best.name_1}${best.county_unitary ? `, ${best.county_unitary}` : ""}`,
          country: String(best.country ?? "England"),
        };
    }
  } catch (e) {
    console.error("locate failed", e);
  }
  return null;
}

// Turns a phrase like "Team leading level 2" into a tsquery that matches any important word,
// ranking courses with more matching words higher.
export function toTsQuery(phrases: string[]): string | null {
  const stop = new Set(["and", "the", "for", "with", "course", "courses", "in", "of", "to", "a", "an", "uk", "level", "certificate", "diploma", "award", "qualification", "introduction", "intro"]);
  // Each phrase must match all its words; any phrase may match. A plain OR of every
  // word matched too much of the directory and was too slow on the database.
  const parts = new Set<string>();
  for (const p of phrases) {
    const words = [...new Set(p.toLowerCase().split(/[^a-z0-9]+/))].filter(
      (w) => w.length >= 2 && !/^\d+$/.test(w) && !stop.has(w),
    );
    // Levels and numbers are left out: they match almost everything. The model checks levels when choosing.
    if (words.length) parts.add(`(${words.slice(0, 4).map((w) => `${w}:*`).join(" & ")})`);
  }
  if (parts.size === 0) return null;
  return [...parts].slice(0, 4).join(" | ");
}

const MODES: Record<number, string> = { 1: "In person", 2: "Online", 3: "Work based", 4: "Blended (online and in person)" };
const STUDY: Record<number, string> = { 1: "Full-time", 2: "Part-time", 3: "Flexible" };
const ATTEND: Record<number, string> = { 1: "Daytime", 2: "Evenings", 3: "Weekends", 4: "Day or block release" };
const UNITS: Record<number, string> = { 1: "day", 2: "week", 3: "month", 4: "year", 5: "hour", 6: "minute" };

export type CourseRow = {
  course_run_id: string;
  course_name: string;
  provider_ukprn: string;
  who_for: string | null;
  deliver_mode: number | null;
  study_mode: number | null;
  attendance: number | null;
  flexible_start: boolean | null;
  start_date: string | null;
  duration_unit: number | null;
  duration_value: number | null;
  cost: number | null;
  cost_description: string | null;
  national: boolean | null;
  location_name: string | null;
  location_town: string | null;
  location_postcode: string | null;
  location_email: string | null;
  location_phone: string | null;
  location_website: string | null;
  course_url: string | null;
  entry_requirements: string | null;
  course_type: number | null;
  education_level: string | null;
};

export type Candidate = CourseRow & { distance_km: number | null; provider_name: string };

export async function searchCourses(
  phrases: string[],
  place: Place | null,
  radiusKm: number,
  max = 12,
): Promise<Candidate[]> {
  const run = (q: string) =>
    db().rpc("search_courses", {
      q,
      p_lat: place?.lat ?? null,
      p_lng: place?.lng ?? null,
      radius_km: radiusKm,
      include_online: true,
      max_results: max,
    });
  const q = toTsQuery(phrases);
  if (!q) return [];
  let { data: hits, error } = await run(q);
  if (error && phrases.length > 1) {
    // Too broad or too slow: try the first (most specific) phrase alone.
    const q1 = toTsQuery(phrases.slice(0, 1));
    if (q1) ({ data: hits, error } = await run(q1));
  }
  if (error) {
    // A step with no courses is better than no pathway at all.
    console.error("Course search failed", error.message);
    return [];
  }
  const ids = (hits as Array<{ course_run_id: string; distance_km: number | null }>).map((h) => h.course_run_id);
  if (ids.length === 0) return [];
  const { data: rows, error: e2 } = await db().from("courses").select("*").in("course_run_id", ids);
  if (e2) throw new Error(`Course lookup failed: ${e2.message}`);
  const byId = new Map((rows as CourseRow[]).map((r) => [r.course_run_id, r]));

  // Check 1 (data): the provider exists and can be contacted, and the course hasn't already started.
  const ukprns = [...new Set((rows as CourseRow[]).map((r) => r.provider_ukprn))];
  const { data: provs } = await db().from("providers").select("ukprn,name,trading_name,phone,email,website").in("ukprn", ukprns);
  const providers = new Map((provs ?? []).map((p) => [p.ukprn as string, p]));
  const today = new Date().toISOString().slice(0, 10);
  return (hits as Array<{ course_run_id: string; distance_km: number | null }>)
    .map((h) => {
      const r = byId.get(h.course_run_id);
      const p = r ? providers.get(r.provider_ukprn) : undefined;
      if (!r || !p) return null;
      const contactable = r.location_phone || r.location_email || r.course_url || r.location_website || p.phone || p.email || p.website;
      if (!contactable) return null;
      if (!r.flexible_start && r.start_date && r.start_date < today) return null;
      return { ...r, distance_km: h.distance_km, provider_name: (p.trading_name || p.name) as string };
    })
    .filter((x): x is Candidate => x !== null);
}

// A compact text version of a candidate for the model to choose from.
export function candidateLine(c: Candidate): string {
  return [
    `id=${c.course_run_id}`,
    `name=${c.course_name}`,
    `provider=${c.provider_name}`,
    c.flexible_start ? "start=flexible" : c.start_date ? `start=${c.start_date}` : "",
    c.education_level ? `level=${c.education_level}` : "",
    `mode=${MODES[c.deliver_mode ?? 0] ?? "unknown"}`,
    c.study_mode ? `study=${STUDY[c.study_mode]}` : "",
    c.attendance ? `when=${ATTEND[c.attendance]}` : "",
    c.distance_km != null ? `distance_km=${c.distance_km.toFixed(1)}` : "",
    `cost=${c.cost == null ? "not listed" : c.cost === 0 ? "free" : `£${c.cost}`}`,
    c.course_type === 4 ? "funding=Free Courses for Jobs" : c.course_type === 6 ? "funding=Skills Bootcamp" : "",
    c.who_for ? `about=${c.who_for.slice(0, 280).replace(/\s+/g, " ")}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function fundingNotes(c: CourseRow): string[] {
  const notes: string[] = [];
  if (c.course_type === 4)
    notes.push("May be free through Free Courses for Jobs if you're 19+ and unemployed or earn under £25,750 a year. Ask the provider to confirm.");
  if (c.course_type === 6) notes.push("Skills Bootcamp: free for most adults, and includes a job interview at the end. Ask the provider to confirm.");
  if (c.course_type === 1) notes.push("English, maths and digital essential skills courses are usually free for adults who need them.");
  if (c.cost === 0 && c.course_type !== 4 && c.course_type !== 6) notes.push("Listed as free. Check whether you meet the provider's conditions.");
  return notes;
}

export async function toCards(
  choices: Array<{ course_run_id: string; reason: string }>,
  candidates: Candidate[],
): Promise<CourseCard[]> {
  const byId = new Map(candidates.map((c) => [c.course_run_id, c]));
  const chosen = choices.map((ch) => ({ ch, c: byId.get(ch.course_run_id) })).filter((x) => x.c) as Array<{
    ch: { course_run_id: string; reason: string };
    c: Candidate;
  }>;
  const ukprns = [...new Set(chosen.map((x) => x.c.provider_ukprn))];
  const providers = new Map<string, Record<string, string | null>>();
  if (ukprns.length) {
    const { data } = await db().from("providers").select("*").in("ukprn", ukprns);
    for (const p of data ?? []) providers.set(p.ukprn, p);
  }
  return chosen.map(({ ch, c }) => {
    const p = providers.get(c.provider_ukprn);
    const where =
      c.deliver_mode === 2 || (c.national && !c.location_town)
        ? "Online"
        : [c.location_name, c.location_town, c.location_postcode].filter(Boolean).join(", ") || "Ask the provider";
    const schedule = [c.study_mode ? STUDY[c.study_mode] : "", c.attendance ? ATTEND[c.attendance] : ""]
      .filter(Boolean)
      .join(", ");
    const unit = c.duration_unit ? UNITS[c.duration_unit] : "";
    return {
      course_run_id: c.course_run_id,
      course_name: c.course_name,
      provider: p?.trading_name || p?.name || "Provider",
      reason: ch.reason,
      where,
      distance_km: c.distance_km,
      delivery: MODES[c.deliver_mode ?? 0] ?? "Ask the provider",
      schedule: schedule || "Ask the provider",
      start: c.flexible_start ? "Flexible, ask for the next date" : c.start_date ? formatDate(c.start_date) : "Ask the provider",
      end: endDate(c),
      enrol: c.course_url
        ? "Enrol through the course page, or contact the provider"
        : "Contact the provider to enrol and ask about deadlines",
      duration: c.duration_value && unit ? `${c.duration_value} ${unit}${c.duration_value === 1 ? "" : "s"}` : "Ask the provider",
      cost:
        c.cost == null
          ? c.cost_description || "Ask the provider"
          : c.cost === 0
            ? "Free"
            : `£${c.cost.toLocaleString("en-GB")}${c.cost_description ? ` (${c.cost_description})` : ""}`,
      funding: fundingNotes(c),
      entry_requirements: c.entry_requirements,
      phone: ukPhone(c.location_phone || p?.phone || null),
      email: c.location_email || p?.email || null,
      website: c.course_url || c.location_website || p?.website || null,
      course_url: c.course_url,
    };
  });
}

// Approximate end date from the start date and duration, when both are known.
function endDate(c: CourseRow): string {
  if (c.flexible_start || !c.start_date || !c.duration_value || !c.duration_unit) return "Ask the provider";
  const d = new Date(`${c.start_date}T12:00:00Z`);
  const n = c.duration_value;
  if (c.duration_unit === 1) d.setUTCDate(d.getUTCDate() + n);
  else if (c.duration_unit === 2) d.setUTCDate(d.getUTCDate() + n * 7);
  else if (c.duration_unit === 3) d.setUTCMonth(d.getUTCMonth() + n);
  else if (c.duration_unit === 4) d.setUTCFullYear(d.getUTCFullYear() + n);
  else return "Ask the provider";
  return `About ${d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`;
}

// Tidy phone numbers from the directory, e.g. "1618867070" -> "0161 886 7070".
function ukPhone(raw: string | null): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+44")) d = "0" + d.slice(3);
  else if (d.startsWith("44") && d.length === 12) d = "0" + d.slice(2);
  else if (/^[1-9]\d{9}$/.test(d)) d = "0" + d;
  if (!/^0\d{10}$/.test(d)) return raw.trim();
  if (/^0(1\d1|11\d)/.test(d)) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  if (/^0(2|3|8|9)/.test(d)) return `${d.slice(0, 3)} ${d.slice(3, 7)} ${d.slice(7)}`;
  return `${d.slice(0, 5)} ${d.slice(5)}`;
}
