import { FileBarChart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Columns } from "@/components/charts/charts";
import { ExportMenu } from "@/components/shared/export-menu";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { getGradeContext } from "@/services/grade-context";
import { getClassFinals, getGradeSheet } from "@/services/grades";
import { getPredicates, getSchool, options, str, uuid, yearOptions } from "@/services/reference";
import { attendanceReport } from "@/services/reports";
import { listStudents } from "@/services/students";
import type { Cell } from "@/utils/csv";
import { formatPercent, formatScore } from "@/utils/format";
import { distribution, gradeStats, predicateFor, ranks } from "@/utils/grades";

export const metadata: Metadata = { title: "Laporan nilai" };
const VIEWS = [{ value: "mapel", label: "Per mata pelajaran" }, { value: "kelas", label: "Per kelas" }, { value: "siswa", label: "Per siswa" }];

export default async function ReportsPage({ searchParams }: PageProps<"/laporan">) {
  const params = await searchParams;
  const profile = await requireProfile();
  const [ctx, school, predicates] = await Promise.all([getGradeContext(params, profile, "baca"), getSchool(), getPredicates()]);
  if (!ctx) return <Card><EmptyState title="Tahun ajaran belum dibuat">Laporan nilai disusun per semester.</EmptyState></Card>;
  const { years, year, semester, classes, cls, subjects, subject, isAdmin } = ctx;
  const view = VIEWS.find((v) => v.value === str(params, "lihat"))?.value ?? "mapel";
  const period = `${semester.name} ${year.name}`;
  const pass = school.passing_grade;

  const students = cls && view === "siswa" ? (await listStudents({ yearId: year.id, classId: cls.id })).rows : [];
  const student = students.find((s) => s.id === uuid(params, "siswa")) ?? students[0];

  let table: { title: string; columns: string[]; rows: Cell[][]; links?: string[]; stats: (number | null)[]; meta: [string, string][]; note?: string } | null = null;

  if (cls && subject && view === "mapel") {
    const sheet = await getGradeSheet({ yearId: year.id, classId: cls.id, subjectId: subject.id, semesterId: semester.id });
    const finals = sheet.students.map((s) => s.final), rank = ranks(finals);
    if (sheet.components.length) table = {
      title: `Rekap nilai ${subject.name}`, meta: [["Kelas", cls.name], ["Semester", period], ["KKM", formatScore(pass)]], stats: finals,
      columns: ["No", "NIS", "Nama", ...sheet.components.map((c) => `${c.name} (${formatScore(c.weight)}%)`), "Nilai akhir", "Predikat", "Peringkat"],
      rows: sheet.students.map((s, i) => [i + 1, s.nis, s.name, ...sheet.components.map((c) => s.scores[c.id] ?? null), s.final, predicateFor(s.final, predicates)?.predicate ?? "", rank[i]]),
      links: sheet.students.map((s) => s.id),
      note: finals.includes(null) ? "Nilai akhir kosong berarti masih ada komponen yang belum dinilai." : undefined,
    };
  } else if (cls && view === "kelas") {
    const [{ rows: list }, finals] = await Promise.all([listStudents({ yearId: year.id, classId: cls.id }), getClassFinals(cls.id, semester.id)]);
    const cols = subjects.filter((s) => finals.some((f) => f.subject_id === s.id));
    const get = new Map(finals.map((f) => [`${f.student_id}${f.subject_id}`, f.final_score]));
    const active = list.filter((s) => s.status === "aktif" || cols.some((c) => get.get(s.id + c.id) != null));
    const averages = active.map((s) => { const v = cols.map((c) => get.get(s.id + c.id) ?? null); return cols.length && !v.includes(null) ? gradeStats(v).average : null; });
    const rank = ranks(averages);
    if (cols.length) table = {
      title: "Rekap nilai kelas", meta: [["Kelas", cls.name], ["Semester", period]], stats: averages,
      columns: ["No", "NIS", "Nama", ...cols.map((c) => c.name), "Rata-rata", "Peringkat"],
      rows: active.map((s, i) => [i + 1, s.nis, s.full_name, ...cols.map((c) => get.get(s.id + c.id) ?? null), averages[i], rank[i]]), links: active.map((s) => s.id),
      note: averages.includes(null) ? "Rata-rata dan peringkat muncul setelah semua mata pelajaran punya nilai akhir." : undefined,
    };
  } else if (cls && view === "siswa" && student) {
    const [finals, att] = await Promise.all([getClassFinals(cls.id, semester.id), attendanceReport("siswa", { student: student.id, semester: semester.id })]);
    const own = finals.filter((f) => f.student_id === student.id);
    if (own.length) table = {
      title: `Laporan nilai ${student.full_name}`, stats: own.map((f) => f.final_score),
      meta: [["NIS", student.nis], ["Kelas", cls.name], ["Semester", period], ["Kehadiran", formatPercent(att[0]?.persentase)]],
      columns: ["No", "Mata pelajaran", "KKM", "Nilai akhir", "Predikat", "Keterangan"],
      rows: subjects.filter((s) => own.some((f) => f.subject_id === s.id)).map((s, i) => {
        const f = own.find((x) => x.subject_id === s.id)!, p = predicateFor(f.final_score, predicates);
        return [i + 1, s.name, pass, f.final_score, p?.predicate ?? "", f.final_score === null ? "Belum lengkap" : f.final_score >= pass ? `Tuntas. ${p?.description ?? ""}` : `Belum tuntas. ${p?.description ?? ""}`];
      }),
    };
  }
  const stats = table && gradeStats(table.stats);
  const nameCol = view === "siswa" ? 1 : 2;

  return (
    <>
      <PageHeader title="Laporan nilai" description="Unduh ke Excel atau PDF, atau cetak langsung. Untuk kehadiran, buka Rekap Kehadiran."
        actions={table && <ExportMenu print data={{ filename: `nilai-${view}-${(view === "siswa" ? student!.full_name : `${cls!.name}${view === "mapel" ? `-${subject!.name}` : ""}`).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, title: table.title, meta: table.meta, columns: table.columns, rows: table.rows, school, landscape: table.columns.length > 8 }} />} />
      <FilterBar filters={[
        { type: "select", name: "lihat", label: "Jenis rekap", options: VIEWS, value: view },
        { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester", "kelas", "mapel", "siswa"] },
        { type: "select", name: "semester", label: "Semester", options: options(year.semesters.map((s) => ({ id: s.id, name: s.name ?? "" }))), value: semester.id, resets: ["kelas", "mapel", "siswa"] },
        { type: "select", name: "kelas", label: "Kelas", options: options(classes), value: cls?.id, resets: ["mapel", "siswa"] },
        ...(view === "mapel" ? [{ type: "select" as const, name: "mapel", label: "Mata pelajaran", options: options(subjects), value: subject?.id }] : []),
        ...(view === "siswa" ? [{ type: "select" as const, name: "siswa", label: "Siswa", options: students.map((s) => ({ value: s.id, label: s.full_name })), value: student?.id }] : []),
      ]} />
      {!table || !stats ? (
        <Card><EmptyState icon={FileBarChart} title="Belum ada nilai untuk dilaporkan" action={(isAdmin || classes.length > 0) && <Button asChild variant="outline"><Link href="/nilai">Isi nilai</Link></Button>}>Laporan tersusun otomatis begitu komponen dan nilai diisi.</EmptyState></Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-4">
              {[["Rata-rata", formatScore(stats.average)], ["Tertinggi", formatScore(stats.highest)], ["Terendah", formatScore(stats.lowest)], ["Tuntas", `${table.stats.filter((s) => s !== null && s >= pass).length} dari ${stats.count}`]].map(([k, v]) => <div key={k} className="bg-card px-5 py-4"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="tabular text-2xl font-extrabold text-primary">{v}</dd></div>)}
            </dl>
          </Card>
          {view !== "siswa" && stats.count > 0 && <Card className="no-print"><CardHeader title="Distribusi nilai" description={view === "kelas" ? "Berdasarkan rata-rata semua mata pelajaran" : "Berdasarkan nilai akhir"} /><div className="px-4 pb-4"><Columns data={distribution(table.stats)} name="Jumlah" /></div></Card>}
          <Card>
            <CardHeader title={table.title} description={table.meta.map(([k, v]) => `${k} ${v}`).join(", ")} />
            <Table>
              <THead><tr>{table.columns.map((c, i) => <Th key={c} className={cn(i > nameCol && !["Predikat", "Keterangan"].includes(c) && "text-right")}>{c}</Th>)}</tr></THead>
              <TBody>{table.rows.map((r, i) => (
                <tr key={i}>{r.map((v, j) => {
                  const col = table.columns[j], score = typeof v === "number" && ["Nilai akhir", "Rata-rata"].includes(col);
                  return (
                    <Td key={j} className={cn(j > nameCol && !["Predikat", "Keterangan"].includes(col) && "text-right", j === nameCol && "min-w-40 font-semibold", score && "font-bold", score && v < pass && "text-danger")}>
                      {j === nameCol && table.links ? <Link className="hover:text-sky hover:underline" href={`/siswa/${table.links[i]}`}>{v}</Link> : col === "Predikat" && v ? <Badge tone="sky">{v}</Badge> : typeof v === "number" ? formatScore(v) : v || "-"}
                    </Td>
                  );
                })}</tr>
              ))}</TBody>
            </Table>
            {table.note && <p className="border-t px-5 py-3 text-sm text-muted-foreground">{table.note}</p>}
          </Card>
        </div>
      )}
    </>
  );
}
