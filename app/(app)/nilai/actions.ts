"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";

const key = { class_id: z.uuid(), subject_id: z.uuid(), semester_id: z.uuid() };

export async function saveComponents(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({
    ...key,
    items: z.array(z.object({
      id: z.union([z.literal(""), z.uuid()]), category: z.enum(["tugas", "kuis", "praktik", "ulangan_harian", "uts", "uas"], "Pilih kategori."),
      name: z.string().trim().min(1, "Nama komponen wajib diisi.").max(60), weight: z.number("Bobot harus angka.").gt(0, "Bobot harus lebih dari 0.").max(100),
      assessed_on: z.iso.date("Tanggal penilaian tidak valid."),
    })).min(1, "Tambahkan minimal satu komponen.").max(40),
  });
  return action(schema, input, async (d, { db }) => {
    if (d.items.reduce((a, i) => a + Math.round(i.weight * 100), 0) !== 10000) throw new UserError("Total bobot harus tepat 100%.");
    const { error } = await db.rpc("save_grade_components", { p_class: d.class_id, p_subject: d.subject_id, p_semester: d.semester_id, p_items: d.items });
    if (error?.code === "23505") throw new UserError("Nama komponen tidak boleh sama.");
    if (error) throw error;
    return null;
  });
}

export async function saveScores(input: unknown): Promise<ActionResult<number>> {
  const score = z.number("Nilai harus angka.").min(0, "Nilai minimal 0.").max(100, "Nilai maksimal 100.").nullable();
  const schema = z.object({ ...key, items: z.array(z.object({ component_id: z.uuid(), student_id: z.uuid(), score })).min(1, "Belum ada nilai yang berubah.").max(5000) });
  return action(schema, input, async (d, { db }) =>
    unwrap(await db.rpc("save_student_grades", { p_class: d.class_id, p_subject: d.subject_id, p_semester: d.semester_id, p_items: d.items })));
}
