// Imports the National Careers Service course directory into Supabase.
// Source: https://www.gov.uk/government/publications/national-careers-service-course-directory
// (Open Government Licence). Runs monthly from GitHub Actions, or by hand:
//   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/import-courses.mjs
// Optional: --providers <file.csv> --courses <file.csv> to import local files instead of downloading.
// Optional: --dry-run to parse and count without writing.

import { createClient } from "@supabase/supabase-js";
import { parse } from "csv-parse";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

const CONTENT_API =
  "https://www.gov.uk/api/content/government/publications/national-careers-service-course-directory";

const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = args.includes("--dry-run");

const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s || null);
const int = (s) => (s === undefined || s === "" ? null : Number.parseInt(s, 10));
const num = (s) => {
  if (s === undefined || s === "") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
};
const bool = (s) => (s === "TRUE" ? true : s === "FALSE" ? false : null);
// Dates are dd/mm/yyyy
const date = (s) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const tidy = (s) =>
  (s || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .join(", ") || null;

async function latestFiles() {
  const res = await fetch(CONTENT_API);
  if (!res.ok) throw new Error(`gov.uk content API returned ${res.status}`);
  const data = await res.json();
  const csvs = (data.details?.attachments || []).filter((a) => a.url?.endsWith(".csv"));
  // Attachments are listed newest first.
  const providers = csvs.find((a) => /providers/i.test(a.title));
  const courses = csvs.find((a) => /courses with regions/i.test(a.title));
  if (!providers || !courses) throw new Error("Could not find the latest CSV files on gov.uk");
  return { providers, courses };
}

async function openCsv(localPath, url) {
  const source = localPath
    ? createReadStream(localPath)
    : Readable.fromWeb((await fetch(url)).body);
  return source.pipe(parse({ columns: true, bom: true, relax_column_count: true }));
}

async function main() {
  let batch = new Date().toISOString().slice(0, 10);
  let providersUrl;
  let coursesUrl;
  const localProviders = argValue("--providers");
  const localCourses = argValue("--courses");
  if (!localProviders || !localCourses) {
    const files = await latestFiles();
    providersUrl = files.providers.url;
    coursesUrl = files.courses.url;
    batch = files.courses.title.replace(/^.*:\s*/, "").trim() || batch;
    console.log(`Importing ${files.courses.title}`);
  }

  if (!dryRun) {
    const missing = ["SUPABASE_URL", "SUPABASE_SECRET_KEY"].filter((k) => !process.env[k]);
    if (missing.length) throw new Error(`Missing repository secret(s): ${missing.join(", ")}`);
    const key = process.env.SUPABASE_SECRET_KEY.trim();
    const kind = key.startsWith("sb_secret_")
      ? "secret key"
      : key.startsWith("sb_publishable_")
        ? "publishable key (wrong one)"
        : key.startsWith("eyJ")
          ? "legacy JWT key"
          : key.startsWith("http")
            ? "a URL (wrong value)"
            : "unrecognised value";
    console.log(`SUPABASE_SECRET_KEY looks like: ${kind}`);
  }
  const supabase = dryRun
    ? null
    : createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
        auth: { persistSession: false },
      });

  async function upsert(table, rows, key) {
    if (dryRun || rows.length === 0) return;
    for (let attempt = 1; ; attempt++) {
      const { error } = await supabase.from(table).upsert(rows, { onConflict: key });
      if (!error) return;
      if (attempt >= 3) throw new Error(`${table} upsert failed: ${error.message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }

  // Providers
  let count = 0;
  let rows = [];
  const seenProviders = new Set();
  for await (const r of await openCsv(localProviders, providersUrl)) {
    // The providers file lists some providers more than once; keep the first.
    if (!r.PROVIDER_UKPRN || seenProviders.has(r.PROVIDER_UKPRN)) continue;
    seenProviders.add(r.PROVIDER_UKPRN);
    rows.push({
      ukprn: r.PROVIDER_UKPRN,
      name: r.PROVIDER_NAME,
      trading_name: r.TRADING_NAME || null,
      address: tidy([r.CONTACT_ADDRESS1, r.CONTACT_ADDRESS2].join(",")),
      town: r.CONTACT_TOWN || null,
      postcode: r.CONTACT_POSTCODE || null,
      website: r.CONTACT_WEBSITE || null,
      phone: r.CONTACT_PHONE || null,
      email: r.CONTACT_EMAIL || null,
      import_batch: batch,
    });
    if (rows.length === 1000) {
      await upsert("providers", rows, "ukprn");
      count += rows.length;
      rows = [];
    }
  }
  await upsert("providers", rows, "ukprn");
  count += rows.length;
  console.log(`Providers: ${count}`);

  // Courses
  count = 0;
  rows = [];
  const seen = new Set();
  for await (const r of await openCsv(localCourses, coursesUrl)) {
    if (!r.COURSE_RUN_ID || seen.has(r.COURSE_RUN_ID)) continue;
    seen.add(r.COURSE_RUN_ID);
    rows.push({
      course_run_id: r.COURSE_RUN_ID,
      course_id: r.COURSE_ID,
      provider_ukprn: r.PROVIDER_UKPRN,
      learn_aim_ref: r.LEARN_AIM_REF || null,
      course_name: clip(r.COURSE_NAME, 300),
      who_for: clip(r.WHO_THIS_COURSE_IS_FOR, 700),
      deliver_mode: int(r.DELIVER_MODE),
      study_mode: int(r.STUDY_MODE),
      attendance: int(r.ATTENDANCE_PATTERN),
      flexible_start: bool(r.FLEXIBLE_STARTDATE),
      start_date: date(r.STARTDATE),
      duration_unit: int(r.DURATION_UNIT),
      duration_value: int(r.DURATION_VALUE),
      cost: num(r.COST),
      cost_description: clip(r.COST_DESCRIPTION, 300),
      national: bool(r.NATIONAL),
      regions: clip(r.REGIONS, 500),
      location_name: r.LOCATION_NAME || null,
      location_address: tidy([r.LOCATION_ADDRESS1, r.LOCATION_ADDRESS2].join(",")),
      location_town: r.LOCATION_TOWN || null,
      location_postcode: r.LOCATION_POSTCODE || null,
      lat: num(r.LOCATION_LATITUDE),
      lng: num(r.LOCATION_LONGITUDE),
      location_email: r.LOCATION_EMAIL || null,
      location_phone: r.LOCATION_TELEPHONE || null,
      location_website: r.LOCATION_WEBSITE || null,
      course_url: r.COURSE_URL || null,
      entry_requirements: clip(r.ENTRY_REQUIREMENTS, 500),
      course_type: int(r.COURSE_TYPE),
      education_level: r.EDUCATION_LEVEL || null,
      updated_date: date(r.UPDATED_DATE),
      import_batch: batch,
    });
    if (rows.length === 1000) {
      await upsert("courses", rows, "course_run_id");
      count += rows.length;
      rows = [];
      if (count % 10000 === 0) console.log(`  courses so far: ${count}`);
    }
  }
  await upsert("courses", rows, "course_run_id");
  count += rows.length;
  console.log(`Courses: ${count}`);

  // Remove courses that are no longer listed.
  if (!dryRun) {
    // Walk the table in primary-key order (fast, uses the index), then delete stale rows in small chunks.
    const stale = [];
    let after = "";
    for (;;) {
      let q = supabase.from("courses").select("course_run_id,import_batch").order("course_run_id").limit(1000);
      if (after) q = q.gt("course_run_id", after);
      const { data, error } = await q;
      if (error) {
        console.warn(`Warning: old-course cleanup skipped (${error.message}).`);
        stale.length = 0;
        break;
      }
      if (!data.length) break;
      for (const r of data) if (r.import_batch !== batch) stale.push(r.course_run_id);
      after = data[data.length - 1].course_run_id;
    }
    let removed = 0;
    for (let i = 0; i < stale.length; i += 200) {
      const ids = stale.slice(i, i + 200);
      const { error } = await supabase.from("courses").delete().in("course_run_id", ids);
      if (error) {
        console.warn(`Warning: some old courses not removed (${error.message}).`);
        break;
      }
      removed += ids.length;
    }
    console.log(`Removed old courses: ${removed}`);
  }
  console.log(dryRun ? "Dry run finished." : `Import ${batch} finished.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
