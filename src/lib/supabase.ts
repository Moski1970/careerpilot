import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

// Server-only client using the secret key. Never import this into client components.
export function db(): SupabaseClient {
  if (!client) {
    const url = supabaseUrl();
    const key = process.env.SUPABASE_SECRET_KEY?.trim();
    if (!url || !key) throw new Error("Supabase is not configured (SUPABASE_URL, SUPABASE_SECRET_KEY)");
    client = createClient(url, key, { auth: { persistSession: false } });
  }
  return client;
}

// The project URL is public, so fall back to it if the setting is missing or mistyped.
const PROJECT_URL = "https://nlduqbnjkzrxdjugqbaz.supabase.co";
export function supabaseUrl(): string {
  const v = process.env.SUPABASE_URL?.trim() ?? "";
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(v)) return v;
  if (v) console.warn("SUPABASE_URL setting is not a Supabase URL; using the project URL instead");
  return PROJECT_URL;
}
