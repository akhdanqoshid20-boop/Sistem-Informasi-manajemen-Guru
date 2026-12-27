"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";

const text = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);

export async function saveSchool(input: unknown): Promise<ActionResult<null>> {
  const schema = z.object({
    name: z.string().trim().min(1, "Nama sekolah wajib diisi.").max(150),
    npsn: z.string().trim().regex(/^(\d{8})?$/, "NPSN harus 8 angka.").transform((v) => v || null),
    address: text(300), phone: text(30), website: text(150), principal_name: text(150), principal_nip: text(30),
    email: z.union([z.literal(""), z.email("Email sekolah tidak valid.")]).transform((v) => v || null),
    timezone: z.enum(["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura"]),
    late_counts_present: z.string().optional().transform((v) => v === "on"),
  });
  return action(schema, input, async (d, { db }) => {
    unwrap(await db.from("schools").update(d).not("id", "is", null).select("id").single());
    return null;
  }, { admin: true });
}

export async function saveYear(input: unknown): Promise<ActionResult<string>> {
  const schema = z.object({
    id: z.union([z.literal(""), z.uuid()]).default(""), name: z.string().trim().regex(/^\d{4}\/\d{4}$/, "Tulis tahun ajaran seperti 2026/2027."),
    start: z.iso.date("Tanggal mulai tidak valid."), second: z.iso.date("Awal semester genap tidak valid."), end: z.iso.date("Tanggal selesai tidak valid."),
  }).refine((d) => d.start < d.second && d.second < d.end, "Urutan tanggal harus: mulai, awal semester genap, lalu selesai.")
    .refine((d) => Number(d.name.slice(5)) === Number(d.name.slice(0, 4)) + 1, "Tahun kedua harus satu tahun setelah tahun pertama.");
  return action(schema, input, async (d, { db }) => {
    const res = await db.rpc("save_academic_year", { p_id: (d.id || null) as unknown as string, p_name: d.name, p_start: d.start, p_second_start: d.second, p_end: d.end });
    if (res.error?.code === "23505") throw new UserError(`Tahun ajaran ${d.name} sudah ada.`);
    return unwrap(res);
  }, { admin: true });
}

export async function activateSemester(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (sid, { db }) => { const { error } = await db.rpc("activate_semester", { p_semester: sid }); if (error) throw error; return null; }, { admin: true });
}

export async function deleteYear(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (yid, { db }) => {
    const { data, error } = await db.from("academic_years").delete().eq("id", yid).select("id");
    if (error?.code === "23503") throw new UserError("Tahun ajaran ini sudah punya kelas atau data lain, jadi tidak bisa dihapus.");
    if (error) throw error;
    if (!data.length) throw new UserError("Tahun ajaran yang sedang aktif tidak bisa dihapus.");
    return null;
  }, { admin: true });
}

export async function savePredicates(passing: number, items: unknown): Promise<ActionResult<null>> {
  const score = (label: string) => z.number(`${label} harus angka.`).min(0, `${label} minimal 0.`).max(100, `${label} maksimal 100.`);
  const schema = z.object({
    passing: score("KKM"),
    items: z.array(z.object({ predicate: z.string().trim().min(1, "Predikat wajib diisi.").max(5, "Predikat maksimal 5 huruf."), min_score: score("Batas nilai"), description: z.string().trim().max(100) })).min(1).max(15),
  });
  return action(schema, { passing, items }, async (d, { db }) => {
    const { error } = await db.rpc("save_grade_settings", { p_items: d.items });
    if (error) throw error;
    unwrap(await db.from("schools").update({ passing_grade: d.passing }).not("id", "is", null).select("id").single());
    return null;
  }, { admin: true });
}

const role = z.enum(["administrator", "guru"], "Pilih peran.");
export async function inviteAccount(input: unknown): Promise<ActionResult<string>> {
  return action(z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Alamat email tidak valid.")), role }), input, async (d, { db }) =>
    unwrap(await db.rpc("invite_account", { p_email: d.email, p_role: d.role })), { admin: true });
}
export async function manageAccount(input: unknown): Promise<ActionResult<null>> {
  return action(z.object({ id: z.uuid(), role, status: z.enum(["menunggu", "aktif", "nonaktif"]) }), input, async (d, { db }) => {
    const { error } = await db.rpc("manage_account", { p_user: d.id, p_role: d.role, p_status: d.status });
    if (error) throw error;
    return null;
  }, { admin: true });
}
export async function cancelInvitation(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (iid, { db }) => { const { error } = await db.from("account_invitations").delete().eq("id", iid); if (error) throw error; return null; }, { admin: true });
}
