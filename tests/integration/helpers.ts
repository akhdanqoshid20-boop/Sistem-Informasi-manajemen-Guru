import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/** Layanan data milik tests/lokal/server-uji.mjs, selalu memakai folder sementara. */
export const API_URL = "http://127.0.0.1:3211", PUBLISHABLE_KEY = "sb_publishable_versi_komputer";

export type Client = SupabaseClient<Database>;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const anon = (): Client => createClient<Database>(API_URL, PUBLISHABLE_KEY, opts);

export const PASSWORD = "Uji-lokal-12345";
export async function createUser(email: string, name: string, confirmed = true) {
  // Kata sandi dipasang lewat pendaftaran, sesudah status pengesahan emailnya ditentukan.
  sql(`insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ('${email.replaceAll("'", "''")}', ${confirmed ? "now()" : "null"}, jsonb_build_object('full_name', '${name.replaceAll("'", "''")}'))`);
  const { data, error } = await anon().auth.signUp({ email, password: PASSWORD });
  if (error) throw error;
  return data.user!.id;
}
export async function confirmEmail(id: string) {
  sql(`update auth.users set email_confirmed_at = now() where id = '${id}'`);
}
export async function signIn(email: string): Promise<Client> {
  const c = anon();
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return c;
}
export function sql(query: string) {
  return execFileSync("curl", ["-sS", "--noproxy", "127.0.0.1", "--fail-with-body", "--data-binary", "@-", "http://127.0.0.1:3299/"], { encoding: "utf8", input: query }).trim();
}
export function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}
