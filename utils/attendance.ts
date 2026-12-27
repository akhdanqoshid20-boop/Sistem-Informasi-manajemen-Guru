import type { Tone } from "@/components/ui/badge";
import type { Enums } from "@/types/database";

export type AttendanceStatus = Enums<"attendance_status">;

/** Urutan dan warna tetap di seluruh aplikasi; lolos uji buta warna, dan selalu didampingi label. */
export const STATUSES: { value: AttendanceStatus; label: string; short: string; color: string; tone: Tone }[] = [
  { value: "hadir", label: "Hadir", short: "H", color: "#059669", tone: "green" },
  { value: "terlambat", label: "Terlambat", short: "T", color: "#F59E0B", tone: "amber" },
  { value: "izin", label: "Izin", short: "I", color: "#0EA5E9", tone: "sky" },
  { value: "sakit", label: "Sakit", short: "S", color: "#6D5BD0", tone: "violet" },
  { value: "alpa", label: "Alpa", short: "A", color: "#DC2626", tone: "red" },
];
export const statusOf = (s: AttendanceStatus) => STATUSES.find((x) => x.value === s)!;

export type ReportRow = {
  key: string; label: string; nis: string | null; total: number; persentase: number;
} & Record<AttendanceStatus, number>;

/** Jumlah gabungan dengan rumus yang sama seperti di database: hadir dibagi pertemuan. */
export function sumRows(rows: ReportRow[], lateCountsPresent: boolean) {
  const t = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, total: 0 };
  for (const r of rows) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r[k];
  const present = t.hadir + (lateCountsPresent ? t.terlambat : 0);
  return { ...t, persentase: t.total ? Math.round((present / t.total) * 1000) / 10 : null };
}
