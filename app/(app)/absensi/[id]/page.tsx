import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getAssignments, getSchool, getToday, isUuid } from "@/services/reference";
import { listStudents } from "@/services/students";
import { SessionBoard } from "./session-board";

export const metadata: Metadata = { title: "Sesi absensi" };

export default async function SessionPage({ params }: PageProps<"/absensi/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = await createClient();
  const [profile, school, today, { data: session, error }] = await Promise.all([
    requireProfile(), getSchool(), getToday(),
    db.from("attendance_sessions").select("*, class:classes(id, name, homeroom_teacher_id), subject:subjects(name)").eq("id", id).maybeSingle(),
  ]);
  if (error) throw error;
  if (!session) notFound();
  const [{ rows: students }, records, assignments] = await Promise.all([
    listStudents({ yearId: session.academic_year_id, classId: session.class_id }),
    db.from("attendance_records").select("*").eq("session_id", id).then(unwrap),
    getAssignments(session.semester_id),
  ]);
  // Cerminan aturan can_take_attendance di database, hanya untuk menyembunyikan tombol.
  const canManage = profile.role === "administrator" || session.class.homeroom_teacher_id === profile.id
    || assignments.some((a) => a.teacher_id === profile.id && a.class_id === session.class_id && (!session.subject_id || a.subject_id === session.subject_id));
  const recorded = new Set(records.map((r) => r.student_id));

  return (
    <>
      <Link href="/absensi" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Absensi QR</Link>
      <SessionBoard
        session={{
          id, name: session.name, date: session.session_date, open: session.status === "dibuka", isToday: session.session_date === today, lateAfter: session.late_after,
          confirm: session.require_confirmation, className: session.class.name, subject: session.subject?.name ?? null,
        }}
        // Siswa nonaktif tetap tampil kalau sudah punya catatan di sesi ini.
        students={students.filter((s) => s.status === "aktif" || recorded.has(s.id)).map((s) => ({ id: s.id, name: s.full_name, nis: s.nis }))}
        initial={records} timezone={school.timezone} canManage={canManage} isAdmin={profile.role === "administrator"}
      />
    </>
  );
}
