import "server-only";
import type { Profile } from "@/lib/auth";
import { getAssignments, getClasses, getPeriod, getSubjects, uuid, type Params } from "@/services/reference";

/**
 * Pilihan kelas dan mapel untuk halaman nilai. mode "tulis" hanya menampilkan yang diampu;
 * "baca" menambahkan semua mapel di kelas perwalian. Database menegakkan aturan yang sama.
 */
export async function getGradeContext(params: Params, profile: Profile, mode: "tulis" | "baca") {
  const { years, year, semester } = await getPeriod(params);
  if (!year || !semester) return null;
  const [allClasses, assignments, subjects] = await Promise.all([getClasses(year.id), getAssignments(semester.id), getSubjects()]);
  const isAdmin = profile.role === "administrator";
  const canSee = (a: { teacher_id: string; class_id: string }) =>
    isAdmin || a.teacher_id === profile.id || (mode === "baca" && allClasses.some((c) => c.id === a.class_id && c.homeroom_teacher_id === profile.id));
  const mine = assignments.filter(canSee);
  const classes = allClasses.filter((c) => mine.some((a) => a.class_id === c.id));
  const cls = classes.find((c) => c.id === uuid(params, "kelas")) ?? classes[0] ?? null;
  const available = subjects.filter((s) => mine.some((a) => a.class_id === cls?.id && a.subject_id === s.id));
  const subject = available.find((s) => s.id === uuid(params, "mapel")) ?? available[0] ?? null;
  return { years, year, semester, classes, cls, subjects: available, subject, isAdmin };
}
