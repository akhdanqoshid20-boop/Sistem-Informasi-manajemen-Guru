import { z } from "zod";
import type { Cell } from "@/utils/csv";

export const STUDENT_STATUS = [
  { value: "aktif", label: "Aktif" }, { value: "lulus", label: "Lulus" },
  { value: "pindah", label: "Pindah" }, { value: "nonaktif", label: "Nonaktif" },
] as const;

const optional = (max: number) => z.string().trim().max(max, `Isian maksimal ${max} huruf.`).default("");
const isDate = (v: string) => !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v);
const safeDate = (v: string) => { try { return isDate(v); } catch { return false; } };

export const studentSchema = z.object({
  nis: z.string().trim().regex(/^[A-Za-z0-9./-]{1,30}$/, "NIS wajib diisi, hanya huruf, angka, titik, garis miring, atau strip."),
  nisn: z.string().trim().regex(/^(\d{10})?$/, "NISN harus 10 angka.").default(""),
  full_name: z.string().trim().min(1, "Nama lengkap wajib diisi.").max(150),
  gender: z.enum(["L", "P"], "Jenis kelamin harus L atau P."),
  birth_place: optional(80),
  birth_date: z.string().trim().refine(safeDate, "Tanggal lahir tidak valid. Contoh: 2010-05-17.").default(""),
  address: optional(300),
  phone: optional(30),
  email: z.union([z.literal(""), z.email("Email siswa tidak valid.")]).default(""),
  status: z.enum(["aktif", "lulus", "pindah", "nonaktif"], "Status siswa tidak dikenal.").default("aktif"),
});

export const IMPORT_COLUMNS = ["NIS", "NISN", "Nama Lengkap", "Jenis Kelamin", "Tempat Lahir", "Tanggal Lahir", "Alamat", "Telepon", "Email", "Kelas", "Status"];
const KEYS: Record<string, string> = {
  nis: "nis", nisn: "nisn", nama: "full_name", namalengkap: "full_name", namasiswa: "full_name", jeniskelamin: "gender", jk: "gender", lp: "gender",
  tempatlahir: "birth_place", tanggallahir: "birth_date", tgllahir: "birth_date", alamat: "address", telepon: "phone", nohp: "phone",
  nomortelepon: "phone", notelepon: "phone", email: "email", kelas: "class_name", status: "status",
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");

/** Terima 2010-05-17, 17/05/2010, 17-5-2010. Format lain dibiarkan supaya ditolak validasi. */
export function normalizeDate(v: string): string {
  const s = v.trim();
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s.slice(0, 10) && /^\d{4}-\d{2}-\d{2}T/.test(s) ? s.slice(0, 10) : s;
}
const normalizeGender = (v: string) => (/^(l|laki.*|pria)$/i.test(v.trim()) ? "L" : /^(p|perempuan|wanita)$/i.test(v.trim()) ? "P" : v.trim());

export type ImportRow = { row: number; data: Record<string, string>; class_name: string; error?: string };

/** Baris pertama yang memuat NIS dan Nama dianggap judul kolom. */
export function parseStudentRows(table: Cell[][]): { rows: ImportRow[]; error?: string } {
  const headIndex = table.findIndex((r) => {
    const keys = r.map((c) => KEYS[norm(String(c ?? ""))]);
    return keys.includes("nis") && keys.includes("full_name");
  });
  if (headIndex < 0) return { rows: [], error: "Judul kolom NIS dan Nama Lengkap tidak ditemukan. Pakai template yang disediakan." };
  const keys = table[headIndex].map((c) => KEYS[norm(String(c ?? ""))]);
  const seen = new Set<string>();
  const rows: ImportRow[] = [];
  table.slice(headIndex + 1).forEach((r, i) => {
    if (r.every((c) => String(c ?? "").trim() === "")) return;
    const raw: Record<string, string> = {};
    // Tanda petik di depan adalah penetral rumus dari ekspor kita sendiri.
    keys.forEach((k, j) => { if (k) raw[k] = String(r[j] ?? "").trim().replace(/^'(?=[=+\-@])/, ""); });
    const { class_name = "", ...rest } = raw;
    const data: Record<string, string> = {
      ...rest, gender: normalizeGender(raw.gender ?? ""), birth_date: normalizeDate(raw.birth_date ?? ""), status: (raw.status || "aktif").toLowerCase(),
    };
    const parsed = studentSchema.safeParse(data);
    let error = parsed.success ? undefined : parsed.error.issues[0].message;
    if (!error && seen.has(data.nis)) error = "NIS ini muncul lebih dari sekali di file.";
    seen.add(data.nis);
    // Status kosong tidak dikirim, supaya siswa yang sudah lulus tidak aktif lagi tanpa sengaja.
    if (!raw.status) delete data.status;
    rows.push({ row: headIndex + 2 + i, data, class_name, error });
  });
  return rows.length ? { rows } : { rows: [], error: "File ini tidak berisi data siswa." };
}
