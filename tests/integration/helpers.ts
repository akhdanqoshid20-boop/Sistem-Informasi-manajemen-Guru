import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/** Integrasi hanya boleh berjalan terhadap Supabase lokal: tes ini membuat dan mengubah data. */
type Stack = { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string };
let stack: Stack | undefined;
export function localStack(): Stack {
  if (!stack) {
    const out = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    stack = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)) as Stack;
    if (!/127\.0\.0\.1|localhost/.test(stack.API_URL)) throw new Error("Tes integrasi hanya untuk Supabase lokal.");
  }
  return stack;
}

export type Client = SupabaseClient<Database>;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = (): Client => createClient<Database>(localStack().API_URL, localStack().SECRET_KEY, opts);
export const anon = (): Client => createClient<Database>(localStack().API_URL, localStack().PUBLISHABLE_KEY, opts);

export const PASSWORD = "Uji-lokal-12345";
export async function createUser(email: string, name: string, confirmed = true) {
  const { data, error } = await service().auth.admin.createUser({
    email, password: PASSWORD, email_confirm: confirmed, user_metadata: { full_name: name },
  });
  if (error) throw error;
  return data.user.id;
}
export async function signIn(email: string): Promise<Client> {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return c;
}
export function sql(query: string) {
  return execFileSync("docker", ["exec", "-i", "supabase_db_sim-guru", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
}
export function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}
