import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

// Server-only client using the secret key. Never import this into client components.
export function db(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("Supabase is not configured (SUPABASE_URL, SUPABASE_SECRET_KEY)");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}
