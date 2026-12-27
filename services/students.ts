import "server-only";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export const PAGE_SIZE = 25;
export type StudentRow = Tables<"students"> & { class_id: string | null; class_name: string | null; grade_name: string | null };
type Filter = { yearId: string; q?: string; gradeId?: string; classId?: string; unassigned?: boolean; status?: string };

const STATUSES = ["aktif", "lulus", "pindah", "nonaktif"] as const;

/** Penempatan kelas mengikuti tahun ajaran yang sedang dipilih. */
export async function listStudents(f: Filter, page?: number): Promise<{ rows: StudentRow[]; total: number }> {
  const db = await createClient();
  const inner = f.classId || f.gradeId;
  const build = () => {
    let q = db.from("students").select(
      `*, enrollments:class_enrollments${inner ? "!inner" : ""}(class_id, class:classes!inner(name, grade_id, grade:grades!inner(name)))` as "*, enrollments:class_enrollments(class_id, class:classes!inner(name, grade_id, grade:grades!inner(name)))",
      { count: "exact" },
    ).eq("enrollments.academic_year_id", f.yearId);
    if (f.classId) q = q.eq("enrollments.class_id", f.classId);
    if (f.gradeId) q = q.eq("enrollments.class.grade_id", f.gradeId);
    if (f.unassigned) q = q.is("enrollments", null);
    const status = STATUSES.find((s) => s === f.status);
    if (status) q = q.eq("status", status);
    if (f.q) {
      // Tanda baca dibuang karena punya arti khusus dalam filter PostgREST.
      const t = f.q.replace(/[^\p{L}\p{N} .'/-]/gu, " ").replace(/"/g, "").trim();
      if (t) q = q.or(`full_name.ilike."%${t}%",nis.ilike."%${t}%",nisn.ilike."%${t}%"`);
    }
    return q.order("full_name").order("id");
  };
  const flat = (rows: NonNullable<Awaited<ReturnType<typeof build>>["data"]>): StudentRow[] =>
    rows.map(({ enrollments: [e], ...s }) => ({ ...s, class_id: e?.class_id ?? null, class_name: e?.class.name ?? null, grade_name: e?.class.grade.name ?? null }));

  if (page) {
    const res = await build().range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (res.error?.code === "PGRST103") return { rows: [], total: res.count ?? 0 };
    return { rows: flat(unwrap(res)), total: res.count ?? 0 };
  }
  // Tanpa halaman: ambil semuanya bertahap karena API membatasi 1.000 baris.
  const all: StudentRow[] = [];
  for (let from = 0; ; from += 1000) {
    const chunk = flat(unwrap(await build().range(from, from + 999)));
    all.push(...chunk);
    if (chunk.length < 1000) return { rows: all, total: all.length };
  }
}

export async function getStudent(id: string) {
  const db = await createClient();
  const { data, error } = await db.from("students")
    .select("*, enrollments:class_enrollments(id, class:classes(id, name, academic_year_id, homeroom_teacher_id, grade:grades(name), year:academic_years(name, start_date)))")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  data?.enrollments.sort((a, b) => b.class.year.start_date.localeCompare(a.class.year.start_date));
  return data;
}
export type StudentDetail = NonNullable<Awaited<ReturnType<typeof getStudent>>>;
