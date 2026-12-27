import { ScanQrCode } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getAssignments, getClasses, getPeriod, getSubjects, getToday, pageNumber } from "@/services/reference";
import { formatDate } from "@/utils/format";
import { SessionForm } from "./session-form";

export const metadata: Metadata = { title: "Absensi QR" };
const SIZE = 12;

export default async function AttendancePage({ searchParams }: PageProps<"/absensi">) {
  const params = await searchParams;
  const [profile, today, { years, year, semester }, subjects] = await Promise.all([requireProfile(), getToday(), getPeriod(params), getSubjects()]);
  const isAdmin = profile.role === "administrator";
  if (!year || !semester) return <Card><EmptyState title="Tahun ajaran belum dibuat" action={isAdmin && <Button asChild><Link href="/pengaturan/tahun-ajaran">Buat tahun ajaran</Link></Button>}>Absensi dicatat per semester.</EmptyState></Card>;

  const page = pageNumber(params);
  const db = await createClient();
  const [classes, assignmentLists, sessions] = await Promise.all([
    getClasses(year.id),
    Promise.all(year.semesters.map((s) => getAssignments(s.id))),
    db.from("attendance_sessions")
      .select("id, name, session_date, status, class:classes!inner(name), subject:subjects(name), attendance_records(count)", { count: "exact" })
      .eq("academic_year_id", year.id).order("session_date", { ascending: false }).order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1),
  ]);
  const rows = sessions.error?.code === "PGRST103" ? [] : unwrap(sessions);
  const active = classes.filter((c) => c.is_active);

  return (
    <>
      <PageHeader title="Absensi QR" description="Pilih kelas, mulai sesi, lalu arahkan kartu siswa ke kamera." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[24rem_minmax(0,1fr)]">
        <Card className="p-5">
          <h2 className="mb-4 font-bold">Mulai sesi baru</h2>
          {active.length ? (
            <SessionForm
              key={year.id} today={today} years={years.map((y) => ({ id: y.id, name: y.name }))} yearId={year.id}
              semesters={year.semesters.map((s) => ({ id: s.id, start: s.start_date, end: s.end_date }))}
              classes={active.map((c) => ({ id: c.id, name: c.name, gradeId: c.grade.id, gradeName: c.grade.name, homeroom: isAdmin || c.homeroom_teacher_id === profile.id }))}
              subjects={subjects.filter((s) => s.is_active).map((s) => ({ id: s.id, name: s.name, gradeId: s.grade_id }))}
              assignments={isAdmin ? null : assignmentLists.flat().filter((a) => a.teacher_id === profile.id).map((a) => ({ classId: a.class_id, subjectId: a.subject_id }))}
            />
          ) : <p className="text-sm text-muted-foreground">{isAdmin ? "Belum ada kelas aktif pada tahun ajaran ini. Tambahkan di menu Tingkatan & Kelas." : "Belum ada kelas yang ditugaskan kepada Anda pada tahun ajaran ini."}</p>}
        </Card>
        <Card>
          <CardHeader title="Daftar sesi" description={`Tahun ajaran ${year.name}, terbaru lebih dulu`} />
          {rows.length ? (
            <>
              <ul className="divide-y border-t">
                {rows.map((s) => (
                  <li key={s.id}>
                    <Link href={`/absensi/${s.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/50">
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.class.name}, {s.subject?.name ?? s.name}</span>
                        <span className="block text-sm text-muted-foreground">{formatDate(s.session_date)}{s.subject ? `, ${s.name}` : ""}</span></span>
                      <span className="tabular hidden text-sm text-muted-foreground sm:block">{(s.attendance_records as unknown as { count: number }[])[0]?.count ?? 0} tercatat</span>
                      <Badge tone={s.status === "dibuka" ? "green" : "neutral"}>{s.status === "dibuka" ? "Dibuka" : "Ditutup"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination page={page} pageSize={SIZE} total={sessions.count ?? 0} />
            </>
          ) : <EmptyState icon={ScanQrCode} title="Belum ada sesi absensi">Sesi yang Anda mulai akan tersimpan di sini.</EmptyState>}
        </Card>
      </div>
    </>
  );
}
