import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE, supabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export type Db = SupabaseClient<Database>;

/** Klien per permintaan. Selalu memakai sesi pengguna, sehingga RLS selalu berlaku. */
export const createClient = cache(async (): Promise<Db> => {
  const store = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Component tidak bisa menulis cookie; proxy.ts yang memperbarui sesi.
        }
      },
    },
  });
});
