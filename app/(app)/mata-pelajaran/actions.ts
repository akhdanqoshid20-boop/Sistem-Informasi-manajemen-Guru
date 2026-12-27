"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";

const optionalId = z.union([z.literal(""), z.uuid()]).default("");

export async function saveSubject(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({
    id: optionalId, code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,20}$/, "Kode hanya huruf, angka, dan strip, maksimal 20."),
    name: z.string().trim().min(1, "Nama mata pelajaran wajib diisi.").max(100), grade_id: optionalId, is_active: z.string().optional(),
  });
  return action(schema, input, async ({ id, ...d }, { db }) => {
    const row = { code: d.code, name: d.name, grade_id: d.grade_id || null, is_active: id ? d.is_active === "on" : true };
    const res = id ? await db.from("subjects").update(row).eq("id", id).select("id").single() : await db.from("subjects").insert(row).select("id").single();
    if (res.error?.code === "23505") throw new UserError(`Kode ${d.code} sudah dipakai mata pelajaran lain.`);
    unwrap(res);
    return null;
  }, { admin: true });
}

export async function deleteSubject(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (subjectId, { db }) => {
    const { data, error } = await db.from("subjects").delete().eq("id", subjectId).select("id");
    if (error?.code === "23503") throw new UserError("Mata pelajaran ini sudah punya penugasan, absensi, atau nilai. Nonaktifkan saja kalau tidak dipakai lagi.");
    if (error) throw error;
    if (!data.length) throw new UserError("Mata pelajaran tidak ditemukan.");
    return null;
  }, { admin: true });
}

/** Satu guru, satu mapel, banyak kelas sekaligus. Penugasan yang sudah ada dilewati. */
export async function assignTeacher(input: unknown): Promise<ActionResult<number>> {
  const schema = z.object({
    teacher_id: z.uuid("Pilih guru."), subject_id: z.uuid(), semester_id: z.uuid(), academic_year_id: z.uuid(),
    classes: z.array(z.uuid()).min(1, "Pilih minimal satu kelas.").max(200),
  });
  return action(schema, input, async ({ classes, ...d }, { db }) => {
    const existing = new Set(unwrap(await db.from("teacher_assignments").select("class_id").eq("teacher_id", d.teacher_id).eq("subject_id", d.subject_id).eq("semester_id", d.semester_id)).map((r) => r.class_id));
    const rows = classes.filter((c) => !existing.has(c)).map((class_id) => ({ ...d, class_id }));
    if (!rows.length) throw new UserError("Guru ini sudah mengampu mata pelajaran tersebut di kelas yang dipilih.");
    return unwrap(await db.from("teacher_assignments").insert(rows).select("id")).length;
  }, { admin: true });
}

export async function removeAssignment(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (assignmentId, { db }) => {
    if (!unwrap(await db.from("teacher_assignments").delete().eq("id", assignmentId).select("id")).length) throw new UserError("Penugasan tidak ditemukan.");
    return null;
  }, { admin: true });
}
