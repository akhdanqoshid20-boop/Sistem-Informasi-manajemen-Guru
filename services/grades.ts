import "server-only";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { listStudents } from "@/services/students";

export type GradeSheet = Awaited<ReturnType<typeof getGradeSheet>>;

/** Satu lembar nilai: kelas x mata pelajaran x semester. Nilai akhir dihitung database. */
export async function getGradeSheet(k: { yearId: string; classId: string; subjectId: string; semesterId: string }) {
  const db = await createClient();
  const [{ rows }, components, finals] = await Promise.all([
    listStudents({ yearId: k.yearId, classId: k.classId }),
    db.from("grade_components").select("id, category, name, weight, assessed_on").eq("class_id", k.classId).eq("subject_id", k.subjectId).eq("semester_id", k.semesterId).order("sort_order").then(unwrap),
    db.from("final_grades").select("student_id, final_score, provisional_score, graded_count, component_count").eq("class_id", k.classId).eq("subject_id", k.subjectId).eq("semester_id", k.semesterId).then(unwrap),
  ]);
  // Per komponen, karena satu kelas besar x banyak komponen bisa melewati batas 1.000 baris API.
  const scores = (await Promise.all(components.map((c) => db.from("student_grades").select("component_id, student_id, score").eq("component_id", c.id).then(unwrap)))).flat();
  const byStudent = new Map<string, Record<string, number>>();
  scores.forEach((s) => byStudent.set(s.student_id, { ...byStudent.get(s.student_id), [s.component_id]: s.score }));
  const finalBy = new Map(finals.map((f) => [f.student_id, f]));
  return {
    components,
    students: rows.filter((s) => s.status === "aktif" || byStudent.has(s.id)).map((s) => ({
      id: s.id, name: s.full_name, nis: s.nis, scores: byStudent.get(s.id) ?? {},
      final: finalBy.get(s.id)?.final_score ?? null, provisional: finalBy.get(s.id)?.provisional_score ?? null,
    })),
  };
}

/** Rekap seluruh mata pelajaran satu kelas dalam satu semester. */
export async function getClassFinals(classId: string, semesterId: string) {
  const db = await createClient();
  const out: { student_id: string; subject_id: string; final_score: number | null; provisional_score: number | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const chunk = unwrap(await db.from("final_grades").select("student_id, subject_id, final_score, provisional_score")
      .eq("class_id", classId).eq("semester_id", semesterId).order("subject_id").order("student_id").range(from, from + 999));
    out.push(...(chunk as typeof out));
    if (chunk.length < 1000) return out;
  }
}
