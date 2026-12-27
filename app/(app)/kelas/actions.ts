"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";

const id = z.union([z.literal(""), z.uuid()]).default("");
const name = (label: string) => z.string().trim().min(1, `${label} wajib diisi.`).max(60, `${label} maksimal 60 huruf.`);
const order = z.coerce.number().int("Urutan harus angka bulat.").min(0).max(999).default(0);

export async function saveLevel(input: unknown): Promise<ActionResult<null>> {
  return action(z.object({ id, name: name("Nama jenjang"), sort_order: order }), input, async ({ id, ...row }, { db }) => {
    unwrap(id ? await db.from("education_levels").update(row).eq("id", id).select("id").single() : await db.from("education_levels").insert(row).select("id").single());
    return null;
  }, { admin: true });
}

export async function saveGrade(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({ id, name: name("Nama tingkatan"), education_level_id: z.uuid("Pilih jenjang."), sort_order: order });
  return action(schema, input, async ({ id, ...row }, { db }) => {
    unwrap(id ? await db.from("grades").update(row).eq("id", id).select("id").single() : await db.from("grades").insert(row).select("id").single());
    return null;
  }, { admin: true });
}

/** Nama boleh lebih dari satu, dipisah koma: "X-A, X-B, X-C". */
export async function addClasses(input: unknown): Promise<ActionResult<number>> {
  const schema = z.object({ names: z.string().trim().min(1, "Nama kelas wajib diisi.").max(1000), grade_id: z.uuid("Pilih tingkatan."), academic_year_id: z.uuid() });
  return action(schema, input, async (d, { db }) => {
    const names = [...new Set(d.names.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean))];
    if (!names.length || names.some((n) => n.length > 60)) throw new UserError("Nama kelas maksimal 60 huruf dan dipisah koma.");
    const res = await db.from("classes").insert(names.map((n) => ({ name: n, grade_id: d.grade_id, academic_year_id: d.academic_year_id }))).select("id");
    if (res.error?.code === "23505") throw new UserError("Salah satu nama kelas sudah ada pada tahun ajaran ini.");
    return unwrap(res).length;
  }, { admin: true });
}

export async function updateClass(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({ id: z.uuid(), name: name("Nama kelas"), grade_id: z.uuid("Pilih tingkatan."), homeroom_teacher_id: id, is_active: z.string().optional() });
  return action(schema, input, async (d, { db }) => {
    const res = await db.from("classes").update({ name: d.name, grade_id: d.grade_id, homeroom_teacher_id: d.homeroom_teacher_id || null, is_active: d.is_active === "on" }).eq("id", d.id).select("id").single();
    if (res.error?.code === "23505") throw new UserError("Nama kelas ini sudah ada pada tahun ajaran yang sama.");
    unwrap(res);
    return null;
  }, { admin: true });
}

const LABEL = {
  education_levels: "Jenjang ini masih punya tingkatan. Hapus tingkatannya dulu.",
  grades: "Tingkatan ini masih dipakai kelas atau mata pelajaran, jadi tidak bisa dihapus.",
  classes: "Kelas ini sudah punya siswa, absensi, atau penugasan guru. Nonaktifkan saja kalau tidak dipakai lagi.",
};
export async function removeStructure(table: keyof typeof LABEL, rowId: string): Promise<ActionResult<null>> {
  return action(z.object({ table: z.enum(["education_levels", "grades", "classes"]), id: z.uuid() }), { table, id: rowId }, async (d, { db }) => {
    const { data, error } = await db.from(d.table).delete().eq("id", d.id).select("id");
    if (error?.code === "23503") throw new UserError(LABEL[d.table]);
    if (error) throw error;
    if (!data.length) throw new UserError("Data tidak ditemukan.");
    return null;
  }, { admin: true });
}

export async function enrollStudents(classId: string, students: string[]): Promise<ActionResult<number>> {
  return action(z.object({ classId: z.uuid(), students: z.array(z.uuid()).min(1, "Pilih minimal satu siswa.").max(500) }), { classId, students }, async (d, { db }) =>
    unwrap(await db.rpc("enroll_students", { p_class: d.classId, p_students: d.students })), { admin: true });
}
