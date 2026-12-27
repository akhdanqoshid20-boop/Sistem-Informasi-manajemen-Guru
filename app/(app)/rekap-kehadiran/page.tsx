import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HorizontalBars, StatusBars } from "@/components/charts/charts";
import { ExportMenu } from "@/components/shared/export-menu";
import { FilterBar, type FilterDef } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { date, getAssignments, getClasses, getPeriod, getSchool, getSubjects, getToday, gradeOptions, month, options, str, uuid, yearOptions } from "@/services/reference";
import { attendanceReport, type ReportGroup } from "@/services/reports";
import { listStudents } from "@/services/students";
import { STATUSES, sumRows } from "@/utils/attendance";
import { formatDate, formatMonth, formatPercent, monthRange, weekRange } from "@/utils/format";

export const metadata: Metadata = { title: "Rekap kehadiran" };
const PERIODS = [{ value: "harian", label: "Harian" }, { value: "mingguan", label: "Mingguan" }, { value: "bulanan", label: "Bulanan" }, { value: "semester", label: "Semester" }, { value: "tahun", label: "Satu tahun ajaran" }];
const GROUPS: { value: ReportGroup; label: string }[] = [{ value: "siswa", label: "Per siswa" }, { value: "kelas", label: "Per kelas" }, { value: "hari", label: "Per hari" }, { value: "minggu", label: "Per minggu" }, { value: "bulan", label: "Per bulan" }, { value: "semester", label: "Per semester" }];

export default async function AttendanceReportPage({ searchParams }: PageProps<"/rekap-kehadiran">) {
  const params = await searchParams;
  const [, school, today, { years, year, semester }, allSubjects] = await Promise.all([requireProfile(), getSchool(), getToday(), getPeriod(params), getSubjects()]);
  if (!year || !semester) return <Card><EmptyState title="Tahun ajaran belum dibuat">Rekap kehadiran disusun per semester.</EmptyState></Card>;

  const period = PERIODS.find((p) => p.value === str(params, "rentang"))?.value ?? "semester";
  const group = GROUPS.find((g) => g.value === str(params, "kelompok"))?.value ?? "siswa";
  const classes = await getClasses(year.id);
  const gradeId = uuid(params, "tingkatan");
  const inGrade = classes.filter((c) => !gradeId || c.grade_id === gradeId);
  const cls = inGrade.find((c) => c.id === uuid(params, "kelas"));
  const day = date(params, "tanggal") ?? today, ym = month(params, "bulan") ?? today.slice(0, 7);
  const range = period === "harian" ? [day, day] : period === "mingguan" ? weekRange(day) : period === "bulanan" ? monthRange(ym) : null;

  const db = await createClient();
  const [assignments, students, sessionRows] = await Promise.all([
    getAssignments(semester.id), cls ? listStudents({ yearId: year.id, classId: cls.id }).then((r) => r.rows) : [],
    db.from("attendance_sessions").select("name").eq("academic_year_id", year.id).order("name").limit(1000).then(unwrap),
  ]);
  const student = students.find((s) => s.id === uuid(params, "siswa"));
  const subjects = allSubjects.filter((s) => assignments.some((a) => a.subject_id === s.id && (!cls || a.class_id === cls.id)));
  const subject = subjects.find((s) => s.id === uuid(params, "mapel"));
  const sessionNames = [...new Set(sessionRows.map((s) => s.name))];
  const sessionName = sessionNames.find((n) => n === str(params, "sesi"));

  const rows = await attendanceReport(group, {
    year: year.id, semester: period === "semester" ? semester.id : undefined, from: range?.[0], to: range?.[1],
    grade: gradeId, classId: cls?.id, subject: subject?.id, student: student?.id, sessionName,
  });
  const total = sumRows(rows, school.late_counts_present);
  const label = (r: (typeof rows)[number], short = false) => group === "hari" ? formatDate(r.key, short ? "short" : "day") : group === "minggu" ? (short ? formatDate(r.key, "short") : `${formatDate(weekRange(r.key)[0], "short")} sampai ${formatDate(weekRange(r.key)[1])}`) : group === "bulan" ? formatMonth(r.key, short) : r.label;
  const periodText = period === "semester" ? `Semester ${semester.name} ${year.name}` : period === "tahun" ? `Tahun ajaran ${year.name}` : period === "bulanan" ? formatMonth(ym) : period === "harian" ? formatDate(day, "day") : `${formatDate(range![0])} sampai ${formatDate(range![1])}`;
  const first = { siswa: "Nama", kelas: "Kelas", hari: "Tanggal", minggu: "Minggu", bulan: "Bulan", semester: "Semester" }[group];
  const nis = group === "siswa";

  const filters: FilterDef[] = [
    { type: "select", name: "rentang", label: "Rentang", options: PERIODS, value: period },
    ...(period === "harian" || period === "mingguan" ? [{ type: "date" as const, name: "tanggal", label: period === "harian" ? "Tanggal" : "Minggu yang memuat", value: day, max: today }] : []),
    ...(period === "bulanan" ? [{ type: "month" as const, name: "bulan", label: "Bulan", value: ym }] : []),
    { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester", "tingkatan", "kelas", "siswa", "mapel", "sesi"] },
    ...(period === "semester" ? [{ type: "select" as const, name: "semester", label: "Semester", options: options(year.semesters.map((s) => ({ id: s.id, name: s.name ?? "" }))), value: semester.id, resets: ["mapel"] }] : []),
    { type: "select", name: "tingkatan", label: "Tingkatan", options: gradeOptions(classes), all: "Semua", resets: ["kelas", "siswa"] },
    { type: "select", name: "kelas", label: "Kelas", options: options(inGrade), all: "Semua", resets: ["siswa", "mapel"] },
    ...(cls ? [{ type: "select" as const, name: "siswa", label: "Siswa", options: students.map((s) => ({ value: s.id, label: s.full_name })), all: "Semua" }] : []),
    { type: "select", name: "mapel", label: "Mata pelajaran", options: options(subjects), all: "Semua" },
    { type: "select", name: "sesi", label: "Sesi", options: sessionNames.map((n) => ({ value: n, label: n })), all: "Semua" },
    { type: "select", name: "kelompok", label: "Kelompokkan", options: GROUPS, value: group },
  ];

  return (
    <>
      <PageHeader title="Rekap kehadiran" description={`${periodText}${student ? `, ${student.full_name}` : cls ? `, kelas ${cls.name}` : ""}.`}
        actions={<ExportMenu print data={{
          filename: `kehadiran-${period}-${(student?.nis ?? cls?.name ?? "semua").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, title: "Rekap kehadiran siswa", school,
          meta: [["Periode", periodText], ["Kelas", cls?.name ?? "Semua kelas"], ...(student ? [["Siswa", `${student.full_name} (${student.nis})`] as [string, string]] : []), ...(subject ? [["Mata pelajaran", subject.name] as [string, string]] : []), ...(sessionName ? [["Sesi", sessionName] as [string, string]] : [])],
          columns: ["No", ...(nis ? ["NIS"] : []), first, ...STATUSES.map((s) => s.label), "Pertemuan", "Kehadiran (%)"],
          rows: [...rows.map((r, i) => [i + 1, ...(nis ? [r.nis] : []), label(r), ...STATUSES.map((s) => r[s.value]), r.total, r.persentase]), ["", ...(nis ? [""] : []), "Jumlah", ...STATUSES.map((s) => total[s.value]), total.total, total.persentase]],
        }} />} />
      <FilterBar filters={filters} />
      {!rows.length ? <Card><EmptyState icon={ClipboardList} title="Belum ada absensi pada rentang ini">Ubah filternya, atau mulai sesi baru di menu Absensi QR.</EmptyState></Card> : (
        <div className="space-y-4">
          <Card>
            <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-6">
              {STATUSES.map((s) => <div key={s.value} className="bg-card px-5 py-4"><dt className="flex items-center gap-2 text-sm text-muted-foreground"><span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />{s.label}</dt><dd className="tabular mt-0.5 text-2xl font-extrabold">{total[s.value]}</dd></div>)}
              <div className="bg-card px-5 py-4"><dt className="text-sm text-muted-foreground">Kehadiran</dt><dd className="tabular mt-0.5 text-2xl font-extrabold text-accent-ink">{formatPercent(total.persentase)}</dd></div>
            </dl>
          </Card>
          {group !== "siswa" && rows.length > 1 && <Card className="no-print"><CardHeader title={group === "kelas" ? "Persentase per kelas" : "Kehadiran dari waktu ke waktu"} /><div className="px-4 pb-4">{group === "kelas" ? <HorizontalBars percent name="Kehadiran" data={rows.map((r) => ({ label: r.label, value: r.persentase }))} /> : <StatusBars data={rows.map((r) => ({ ...r, label: label(r, true) }))} />}</div></Card>}
          <Card>
            <Table>
              <THead><tr><Th className="w-12">No</Th><Th>{first}</Th>{nis && <Th>NIS</Th>}{STATUSES.map((s) => <Th key={s.value} className="text-right">{s.label}</Th>)}<Th className="text-right">Pertemuan</Th><Th className="text-right">Kehadiran</Th></tr></THead>
              <TBody>
                {rows.map((r, i) => (
                  <tr key={r.key} className="hover:bg-muted/40"><Td className="text-muted-foreground">{i + 1}</Td><Td className="min-w-40 font-semibold">{nis ? <Link href={`/siswa/${r.key}`} className="hover:text-sky hover:underline">{r.label}</Link> : label(r)}</Td>{nis && <Td>{r.nis}</Td>}
                    {STATUSES.map((s) => <Td key={s.value} className="text-right">{r[s.value]}</Td>)}<Td className="text-right">{r.total}</Td><Td className="text-right font-bold">{formatPercent(r.persentase)}</Td></tr>
                ))}
              </TBody>
            </Table>
            <p className="border-t px-5 py-3 text-sm text-muted-foreground">Kehadiran = jumlah hadir dibagi jumlah pertemuan x 100%. {school.late_counts_present ? "Terlambat dihitung hadir." : "Terlambat tidak dihitung hadir."}</p>
          </Card>
        </div>
      )}
    </>
  );
}
