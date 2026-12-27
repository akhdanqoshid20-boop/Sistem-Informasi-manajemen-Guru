import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type Profile = Tables<"profiles">;

export const getProfile = cache(async (): Promise<Profile | null> => {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("id", id).maybeSingle();
  return profile;
});

/** Wajib login dan berstatus aktif. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.status !== "aktif") redirect("/menunggu");
  return profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== "administrator") redirect("/dashboard");
  return profile;
}
