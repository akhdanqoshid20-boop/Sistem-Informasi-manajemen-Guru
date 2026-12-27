"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { listStudents } from "@/services/students";

export type Candidate = { id: string; full_name: string; nis: string; from_class: string | null };

export async function findCandidates(input: { yearId: string; sourceYearId: string; q: string }): Promise<ActionResult<Candidate[]>> {
  const schema = z.object({ yearId: z.uuid(), sourceYearId: z.union([z.literal(""), z.uuid()]), q: z.string().max(80) });
  return action(schema, input, async (d) => {
    const { rows: free } = await listStudents({ yearId: d.yearId, unassigned: true, status: "aktif" });
    const from = d.sourceYearId ? new Map((await listStudents({ yearId: d.sourceYearId, status: "aktif" })).rows.map((s) => [s.id, s.class_name])) : null;
    const q = d.q.toLowerCase();
    return free
      .map((s) => ({ id: s.id, full_name: s.full_name, nis: s.nis, from_class: from?.get(s.id) ?? null }))
      .filter((s) => (!from || s.from_class) && (!q || [s.full_name, s.nis, s.from_class ?? ""].some((v) => v.toLowerCase().includes(q))))
      .sort((a, b) => (a.from_class ?? "").localeCompare(b.from_class ?? "") || a.full_name.localeCompare(b.full_name))
      .slice(0, 300);
  }, { admin: true });
}
