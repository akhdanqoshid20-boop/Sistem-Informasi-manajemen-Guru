"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";
import { getClasses } from "@/services/reference";
import { studentSchema } from "@/utils/student-import";

const optionalId = z.union([z.literal(""), z.uuid()]).default("");

export async function saveStudent(input: unknown): Promise<ActionResult<string>> {
  return action(studentSchema.extend({ id: optionalId, class_id: optionalId }), input, async (data, { db }) =>
    unwrap(await db.rpc("save_student", { p_student: data })), { admin: true });
}

export async function deleteStudent(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (studentId, { db }) => {
    const { data, error } = await db.from("students").delete().eq("id", studentId).select("id");
    if (error?.code === "23503") throw new UserError("Siswa ini punya riwayat absensi atau nilai. Ubah statusnya menjadi Pindah, Lulus, atau Nonaktif supaya riwayatnya tidak hilang.");
    if (error) throw error;
    if (!data.length) throw new UserError("Siswa tidak ditemukan.");
    return null;
  }, { admin: true });
}

export type ImportResult = { created: number; updated: number; errors: { row: number; nis: string; message: string }[] };
const rowSchema = z.object({ row: z.number().int(), class_name: z.string().max(60), data: z.record(z.string(), z.string().max(300)) });

export async function importStudents(yearId: string, rows: unknown): Promise<ActionResult<ImportResult>> {
  return action(z.object({ yearId: z.uuid(), rows: z.array(rowSchema).min(1).max(500) }), { yearId, rows }, async (input, { db }) => {
    const key = (s: string) => s.toLowerCase().replace(/\s+/g, "");
    const classes = new Map((await getClasses(input.yearId)).map((c) => [key(c.name), c.id]));
    const errors: ImportResult["errors"] = [];
    const payload = [];
    for (const r of input.rows) {
      const classId = r.class_name ? classes.get(key(r.class_name)) : "";
      const parsed = studentSchema.safeParse(r.data);
      if (classId === undefined) errors.push({ row: r.row, nis: r.data.nis ?? "", message: `Kelas "${r.class_name}" belum ada pada tahun ajaran ini.` });
      else if (!parsed.success) errors.push({ row: r.row, nis: r.data.nis ?? "", message: parsed.error.issues[0].message });
      else payload.push({ ...parsed.data, status: r.data.status ?? "", class_id: classId, row: r.row });
    }
    if (!payload.length) return { created: 0, updated: 0, errors };
    const res = unwrap(await db.rpc("import_students", { p_rows: payload })) as unknown as ImportResult;
    return { ...res, errors: [...errors, ...res.errors].sort((a, b) => a.row - b.row) };
  }, { admin: true });
}

export async function generateQr(studentIds: string[], replace = false): Promise<ActionResult<number>> {
  return action(z.object({ ids: z.array(z.uuid()).min(1, "Belum ada siswa yang dipilih.").max(2000), replace: z.boolean() }), { ids: studentIds, replace }, async (d, { db }) =>
    unwrap(await db.rpc("generate_qr_tokens", { p_students: d.ids, p_replace: d.replace })));
}
