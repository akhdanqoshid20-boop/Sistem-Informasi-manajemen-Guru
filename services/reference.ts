import "server-only";
import { cache } from "react";
import { unwrap } from "@/lib/errors";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/utils/format";

export type Params = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parameter URL adalah masukan bebas: hanya bentuk yang benar yang diteruskan ke database. */
export const str = (p: Params, k: string) => (typeof p[k] === "string" ? (p[k] as string).trim().slice(0, 100) : "");
export const uuid = (p: Params, k: string) => (UUID.test(str(p, k)) ? str(p, k) : undefined);
export const date = (p: Params, k: string) => {
  const v = str(p, k);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined;
};
export const month = (p: Params, k: string) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(str(p, k)) ? str(p, k) : undefined);
export const pageNumber = (p: Params) => Math.min(100000, Math.max(1, Number.parseInt(str(p, "hal"), 10) || 1));
export const isUuid = (v: string) => UUID.test(v);

/** RLS menyembunyikan sekolah dari akun yang belum aktif, jadi statusnya diperiksa lebih dulu. */
export const getSchool = cache(async () => {
  await requireProfile();
  return unwrap(await (await createClient()).from("schools").select("*").single());
});
export const getToday = cache(async () => todayIn((await getSchool()).timezone));

export const getYears = cache(async () =>
  unwrap(await (await createClient()).from("academic_years").select("*, semesters(*)").order("start_date", { ascending: false })
    .order("term", { referencedTable: "semesters" })));

/** Tahun ajaran dan semester terpilih: dari URL, lalu yang aktif, lalu yang terbaru. */
export async function getPeriod(p: Params) {
  const years = await getYears();
  const semesterParam = uuid(p, "semester");
  const year = years.find((y) => y.id === uuid(p, "tahun"))
    ?? years.find((y) => y.semesters.some((s) => s.id === semesterParam))
    ?? years.find((y) => y.is_active) ?? years[0] ?? null;
  const semester = year?.semesters.find((s) => s.id === semesterParam)
    ?? year?.semesters.find((s) => s.is_active) ?? year?.semesters[0] ?? null;
  return { years, year, semester };
}

export const getLevels = cache(async () =>
  unwrap(await (await createClient()).from("education_levels").select("*, grades(*)").order("sort_order").order("name")
    .order("sort_order", { referencedTable: "grades" }).order("name", { referencedTable: "grades" })));

export const getClasses = cache(async (yearId: string) =>
  unwrap(await (await createClient()).from("classes").select("*, grade:grades(id, name, sort_order)").eq("academic_year_id", yearId).order("name"))
    .sort((a, b) => a.grade.sort_order - b.grade.sort_order || a.name.localeCompare(b.name, "id", { numeric: true })));

export const getSubjects = cache(async () =>
  unwrap(await (await createClient()).from("subjects").select("*, grade:grades(id, name)").order("name")));

export const getTeachers = cache(async () => unwrap(await (await createClient()).rpc("teacher_directory")));
export const teacherNames = async () => new Map((await getTeachers()).map((t) => [t.id, t.full_name]));

export const getAssignments = cache(async (semesterId: string) =>
  unwrap(await (await createClient()).from("teacher_assignments")
    .select("id, teacher_id, subject_id, class_id, subject:subjects(id, code, name), class:classes!inner(id, name, grade_id)")
    .eq("semester_id", semesterId)));

export const getPredicates = cache(async () =>
  unwrap(await (await createClient()).from("grade_settings").select("*").order("min_score", { ascending: false })));

export const yearOptions = (years: { id: string; name: string }[]) => years.map((y) => ({ value: y.id, label: y.name }));
export const options = (rows: { id: string; name: string }[]) => rows.map((r) => ({ value: r.id, label: r.name }));
export const gradeOptions = (classes: { grade: { id: string; name: string } }[]) =>
  [...new Map(classes.map((c) => [c.grade.id, c.grade.name]))].map(([value, label]) => ({ value, label }));
