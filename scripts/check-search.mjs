// Health check: runs a few course searches against Supabase and reports timings.
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});
const { count, error: ce } = await db.from("courses").select("*", { count: "exact", head: true });
console.log("courses:", count, ce?.message ?? "");
const queries = process.env.QUERIES
  ? process.env.QUERIES.split(";")
  : [
      "(supporting:* & teaching:* & learning:*) | (teaching:* & assistant:*)",
      "(functional:* & skills:* & maths:*) | (maths:* & gcse:*)",
      "(health:* & social:* & care:*)",
      "(forklift:*) | (fork:* & lift:* & truck:*)",
      "(team:* & leading:*) | (leadership:* & management:*)",
    ];
let failed = false;
for (const q of queries) {
  const t = Date.now();
  const { data, error } = await db.rpc("search_courses", {
    q, p_lat: 53.578, p_lng: -2.429, radius_km: 32, include_online: true, max_results: 15,
  });
  console.log(`${q} -> ${error ? "ERROR " + error.message : data.length + " results"} in ${Date.now() - t} ms`);
  if (error) failed = true;
}
if (failed) process.exit(1);
