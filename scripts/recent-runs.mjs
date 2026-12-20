// Lists the latest AI runs (task, model, tokens, cost). No conversation content is stored.
import { createClient } from "@supabase/supabase-js";
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data, error } = await db.from("ai_runs").select("*").order("created_at", { ascending: false }).limit(30);
if (error) { console.log("ERROR", error.message); process.exit(1); }
for (const r of data) console.log(JSON.stringify(r));
