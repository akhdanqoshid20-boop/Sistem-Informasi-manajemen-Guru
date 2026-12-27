"use server";

import { z } from "zod";
import { action, type ActionResult } from "@/lib/action";
import { unwrap, UserError } from "@/lib/errors";
import type { Tables } from "@/types/database";
import type { AttendanceStatus } from "@/utils/attendance";

export async function openSession(input: unknown): Promise<ActionResult<string>> {
  const schema = z.object({
    class_id: z.uuid("Pilih kelas."), subject_id: z.union([z.literal(""), z.uuid()]).default(""),
    date: z.iso.date("Tanggal tidak valid."), name: z.string().trim().min(1, "Nama sesi wajib diisi.").max(60),
    late_after: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/, "Jam tidak valid.")]).default(""),
    require_confirmation: z.string().optional(),
  });
  return action(schema, input, async (d, { db }) => unwrap(await db.rpc("open_attendance_session", {
    p_class: d.class_id, p_subject: (d.subject_id || null) as unknown as string, p_date: d.date, p_name: d.name,
    p_late_after: d.late_after || undefined, p_require_confirmation: d.require_confirmation === "on",
  })));
}

export type ScanCode = "berhasil" | "sudah_absen" | "perlu_konfirmasi" | "bukan_kelas_ini" | "qr_tidak_dikenal" | "sesi_ditutup" | "bukan_hari_ini";
export type ScanResult = { code: ScanCode; student?: { id: string; nis: string; full_name: string }; status?: AttendanceStatus; recorded_at?: string };

export async function scanQr(sessionId: string, token: string, confirmed = false): Promise<ActionResult<ScanResult>> {
  return action(z.object({ sessionId: z.uuid(), token: z.string().max(500), confirmed: z.boolean() }), { sessionId, token, confirmed }, async (d, { db }) =>
    unwrap(await db.rpc("scan_attendance", { p_session: d.sessionId, p_token: d.token, p_confirmed: d.confirmed })) as unknown as ScanResult);
}

export async function setAttendance(input: unknown): Promise<ActionResult<Tables<"attendance_records">>> {
  const schema = z.object({
    session_id: z.uuid(), student_id: z.uuid(), status: z.enum(["hadir", "terlambat", "izin", "sakit", "alpa"], "Pilih status."),
    note: z.string().trim().max(300, "Catatan maksimal 300 huruf.").default(""),
  });
  return action(schema, input, async (d, { db }) =>
    unwrap(await db.rpc("set_attendance", { p_session: d.session_id, p_student: d.student_id, p_status: d.status, p_note: d.note || undefined })) as unknown as Tables<"attendance_records">);
}

export async function closeSession(id: string, markAbsent: boolean): Promise<ActionResult<number>> {
  return action(z.object({ id: z.uuid(), markAbsent: z.boolean() }), { id, markAbsent }, async (d, { db }) =>
    db.rpc("close_attendance_session", { p_session: d.id, p_mark_absent: d.markAbsent }).then(({ data, error }) => { if (error) throw error; return data; }));
}
export async function reopenSession(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (sid, { db }) => { const { error } = await db.rpc("reopen_attendance_session", { p_session: sid }); if (error) throw error; return null; });
}
export async function deleteSession(id: string): Promise<ActionResult<null>> {
  return action(z.uuid(), id, async (sid, { db }) => { const { error } = await db.rpc("delete_attendance_session", { p_session: sid }); if (error) throw error; return null; });
}

export type HistoryRow = { id: string; old_status: AttendanceStatus | null; new_status: AttendanceStatus; note: string | null; created_at: string; by: string };
export async function attendanceHistory(sessionId: string, studentId: string): Promise<ActionResult<HistoryRow[]>> {
  return action(z.object({ s: z.uuid(), t: z.uuid() }), { s: sessionId, t: studentId }, async (d, { db }) => {
    const [rows, names] = await Promise.all([
      db.from("attendance_status_history").select("id, old_status, new_status, note, created_at, changed_by").eq("session_id", d.s).eq("student_id", d.t).order("created_at", { ascending: false }).then(unwrap),
      db.rpc("teacher_directory").then(unwrap),
    ]);
    if (!rows) throw new UserError("Riwayat tidak ditemukan.");
    const by = new Map(names.map((n) => [n.id, n.full_name]));
    return rows.map(({ changed_by, ...r }) => ({ ...r, by: by.get(changed_by ?? "") ?? "Akun nonaktif" }));
  });
}
