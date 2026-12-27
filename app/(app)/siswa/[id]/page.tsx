import { ArrowLeft, ClipboardList, SquarePen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TrendLine } from "@/components/charts/charts";
import { FilterBar } from "@/components/shared/filter-bar";
import { QrCard } from "@/components/shared/qr-card";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getQrCodes } from "@/services/qr";
import { getClasses, getPeriod, getPredicates, getSchool, isUuid, options, yearOptions } from "@/services/reference";
import { attendanceReport } from "@/services/reports";
import { getStudent } from "@/services/students";
import { STATUSES, statusOf, sumRows } from "@/utils/attendance";
import { formatDate, formatPercent, formatScore, formatTime } from "@/utils/format";
import { categoryLabel, predicateFor } from "@/utils/grades";
import { STUDENT_STATUS } from "@/utils/student-import";
import { StudentActions } from "../student-actions";
import { QrTools } from "./qr-tools";

export const metadata: Metadata = { title: "Profil siswa" };

export default async function StudentPage({ params, searchParams }: PageProps<"/siswa/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [profile, school, { years, year, semester }, student, predicates] = await Promise.all([
    requireProfile(), getSchool(), getPeriod(await searchParams), getStudent(id), getPredicates(),
  ]);
  if (!student) notFound();
  const isAdmin = profile.role === "administrator";
  const enrollment = student.enrollments.find((e) => e.class.academic_year_id === year?.id);
  const canQr = isAdmin || student.enrollments.some((e) => e.class.homeroom_teacher_id === profile.id);

  const db = await createClient();
  const [classes, codes, report, history, finals, scores] = await Promise.all([
    year ? getClasses(year.id) : [],
    canQr ? getQrCodes([id]) : new Map<string, { payload: string; svg: string }>(),
    semester ? attendanceReport("siswa", { student: id, semester: semester.id }) : [],
    semester ? db.from("attendance_records")
      .select("id, status, method, note, recorded_at, session:attendance_sessions!inner(session_date, name, semester_id, subject:subjects(name))")
      .eq("student_id", id).eq("session.semester_id", semester.id).order("recorded_at", { ascending: false }).limit(60).then(unwrap) : [],
    semester ? db.from("final_grades").select("*").eq("student_id", id).eq("semester_id", semester.id).then(unwrap) : [],
    semester ? db.from("student_grades")
      .select("score, component:grade_components!inner(name, category, weight, assessed_on, subject_id, semester_id, subject:subjects(name))")
      .eq("student_id", id).eq("component.semester_id", semester.id).then(unwrap) : [],
  ]);
  const sum = sumRows(report, school.late_counts_present);
  const qr = codes.get(id);
  const byDate = [...scores].sort((a, b) => a.component.assessed_on.localeCompare(b.component.assessed_on));
  const subjects = [...new Map(scores.map((s) => [s.component.subject_id, s.component.subject.name]))].sort((a, b) => a[1].localeCompare(b[1]));
  // Rata-rata per tanggal penilaian supaya satu garis tetap terbaca.
  const trend = [...new Set(byDate.map((s) => s.component.assessed_on))].map((d) => {
    const on = byDate.filter((s) => s.component.assessed_on === d);
    return { label: formatDate(d, "short"), value: Math.round((on.reduce((a, s) => a + s.score, 0) / on.length) * 10) / 10 };
  });

  return (
    <>
      <Link href="/siswa" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Data siswa</Link>
      <PageHeader
        title={student.full_name}
        description={`NIS ${student.nis}. ${enrollment ? `Kelas ${enrollment.class.name}` : "Belum ditempatkan"}, tahun ajaran ${year?.name ?? "-"}.`}
        actions={isAdmin && year && <StudentActions buttons afterDelete="/siswa" student={student} classId={enrollment?.class.id ?? null} yearName={year.name} classes={classes.map((c) => ({ id: c.id, name: c.name, grade: c.grade.name }))} />}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="space-y-4">
          {canQr && (
            <Card className="p-5">
              <h2 className="mb-3 font-bold">Kartu QR</h2>
              {qr ? <QrCard svg={qr.svg} name={student.full_name} nis={student.nis} className={enrollment?.class.name ?? "-"} school={school.name} />
                : <p className="text-sm text-muted-foreground">Siswa ini belum punya QR.</p>}
              <QrTools studentId={id} name={student.full_name} nis={student.nis} payload={qr?.payload ?? null} />
            </Card>
          )}
          <Card>
            <CardHeader title="Biodata" action={<Badge tone={student.status === "aktif" ? "green" : "neutral"}>{STUDENT_STATUS.find((s) => s.value === student.status)?.label}</Badge>} />
            <dl className="divide-y border-t text-sm">
              {[
                ["NISN", student.nisn], ["Jenis kelamin", student.gender === "L" ? "Laki-laki" : "Perempuan"],
                ["Tempat, tanggal lahir", [student.birth_place, student.birth_date && formatDate(student.birth_date)].filter(Boolean).join(", ")],
                ["Alamat", student.address], ["Telepon", student.phone], ["Email", student.email],
              ].map(([k, v]) => <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 px-5 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="break-words font-medium">{v || "-"}</dd></div>)}
            </dl>
          </Card>
          <Card>
            <CardHeader title="Riwayat kelas" />
            {student.enrollments.length ? <ul className="divide-y border-t text-sm">{student.enrollments.map((e) => <li key={e.id} className="flex justify-between px-5 py-2.5"><span className="font-semibold">{e.class.name}</span><span className="text-muted-foreground">{e.class.year.name}</span></li>)}</ul>
              : <p className="px-5 pb-5 text-sm text-muted-foreground">Belum pernah ditempatkan di kelas.</p>}
          </Card>
        </div>

        <div className="min-w-0">
          {year && semester && <FilterBar filters={[
            { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester"] },
            { type: "select", name: "semester", label: "Semester", options: options(year.semesters.map((s) => ({ id: s.id, name: s.name ?? "" }))), value: semester.id },
          ]} />}
          <div className="space-y-4">
            <Card>
              <CardHeader title="Kehadiran" description={sum.total ? `${formatPercent(sum.persentase)} hadir dari ${sum.total} pertemuan` : undefined} />
              {history.length ? (
                <>
                  <dl className="grid grid-cols-5 border-y text-center">
                    {STATUSES.map((s) => <div key={s.value} className="border-l py-3 first:border-l-0"><dt className="text-xs text-muted-foreground">{s.label}</dt><dd className="tabular text-lg font-bold">{sum[s.value]}</dd></div>)}
                  </dl>
                  <div className="max-h-96 overflow-y-auto">
                    <Table><THead><tr><Th>Tanggal</Th><Th>Sesi</Th><Th>Jam</Th><Th>Status</Th></tr></THead>
                      <TBody>{history.map((r) => (
                        <tr key={r.id}><Td className="whitespace-nowrap">{formatDate(r.session.session_date)}</Td><Td>{r.session.subject?.name ?? r.session.name}{r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}</Td>
                          <Td>{r.method === "otomatis" ? "-" : formatTime(r.recorded_at, school.timezone)}</Td><Td><Badge tone={statusOf(r.status).tone}>{statusOf(r.status).label}</Badge></Td></tr>
                      ))}</TBody></Table>
                  </div>
                </>
              ) : <EmptyState icon={ClipboardList} title="Belum ada catatan kehadiran semester ini" />}
            </Card>
            <Card>
              <CardHeader title="Nilai" />
              {subjects.length ? (
                <>
                  {trend.length > 1 && <div className="px-4 pb-2"><p className="px-1 text-sm text-muted-foreground">Rata-rata per tanggal penilaian</p><TrendLine data={trend} name="Rata-rata" /></div>}
                  <Table><THead><tr><Th>Mata pelajaran</Th><Th>Rincian</Th><Th className="text-right">Nilai akhir</Th><Th>Predikat</Th></tr></THead>
                    <TBody>{subjects.map(([sid, name]) => {
                      const f = finals.find((x) => x.subject_id === sid);
                      return (
                        <tr key={sid}><Td className="font-semibold">{name}</Td>
                          <Td className="text-muted-foreground">{byDate.filter((s) => s.component.subject_id === sid).map((s) => `${s.component.name || categoryLabel(s.component.category)} ${formatScore(s.score)}`).join(", ")}</Td>
                          <Td className="text-right font-bold">{f?.final_score != null ? formatScore(f.final_score) : <span className="font-normal text-muted-foreground">Sementara {formatScore(f?.provisional_score)}</span>}</Td>
                          <Td>{predicateFor(f?.final_score ?? null, predicates)?.predicate ?? "-"}</Td></tr>
                      );
                    })}</TBody></Table>
                </>
              ) : <EmptyState icon={SquarePen} title="Belum ada nilai semester ini">{!isAdmin && "Anda hanya melihat nilai mata pelajaran yang Anda ampu, atau seluruh nilai bila Anda wali kelasnya."}</EmptyState>}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
