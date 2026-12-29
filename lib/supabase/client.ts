import { createBrowserClient } from "@supabase/ssr";
import { SESSION_COOKIE, supabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export function createClient() {
  const { url, key } = supabaseEnv();
  // Dari HP, halaman dan layanan data memakai alamat https yang sama.
  const base = window.location.protocol === "https:" ? window.location.origin : url;
  return createBrowserClient<Database>(base, key, { cookieOptions: SESSION_COOKIE });
}
