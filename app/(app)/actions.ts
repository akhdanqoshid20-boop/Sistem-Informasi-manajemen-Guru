"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap } from "@/lib/errors";

export type SearchHit = { type: "siswa" | "kelas" | "mapel"; id: string; title: string; subtitle: string };

export async function globalSearch(query: string): Promise<ActionResult<SearchHit[]>> {
  return action(z.string().trim().min(2).max(80), query, async (q, { db }) =>
    unwrap(await db.rpc("global_search", { p_query: q })) as unknown as SearchHit[]);
}

export async function markNotificationsRead(id?: string): Promise<ActionResult<null>> {
  return action(z.uuid().optional(), id, async (one, { db, profile }) => {
    let q = db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", profile.id).is("read_at", null);
    if (one) q = q.eq("id", one);
    const { error } = await q;
    if (error) throw error;
    return null;
  });
}

export async function updateProfile(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({
    full_name: z.string().trim().min(2, "Nama minimal dua huruf.").max(150),
    nip: z.string().trim().max(30).transform((v) => v || null),
    phone: z.string().trim().max(30).transform((v) => v || null),
  });
  return action(schema, input, async (data, { db, profile }) => {
    const { error } = await db.from("profiles").update(data).eq("id", profile.id);
    if (error) throw error;
    return null;
  });
}
