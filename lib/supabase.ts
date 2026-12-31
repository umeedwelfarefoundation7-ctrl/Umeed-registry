import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Resolves the active deployment origin for Supabase Auth redirects (Vercel / custom domain / local).
 * Priority: NEXT_PUBLIC_SITE_URL -> browser window.location.origin -> NEXT_PUBLIC_VERCEL_URL.
 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  const vercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL?.trim();
  if (vercelUrl) {
    const withProtocol = vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;
    return withProtocol.replace(/\/+$/, "");
  }

  return "http://localhost:3000";
}

export const supabase = createClient(supabaseUrl || "https://placeholder.supabase.co", supabaseAnonKey || "placeholder");

/**
 * Returns true if Supabase is configured AND reachable (can query the DB).
 * Used by AppHome to decide: real data vs. mock data.
 */
export async function checkSupabaseConnection(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const { error } = await supabase.from("patients").select("patient_id").limit(1);
    return !error;
  } catch {
    return false;
  }
}
