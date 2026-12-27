import { BookOpen, CalendarPlus, ChartNoAxesColumn, CircleAlert, GraduationCap, ScanQrCode, Shapes, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { HorizontalBars, StatusBars, TrendLine } from "@/components/charts/charts";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { date, getAssignments, getClasses, getPeriod, getSchool, getToday, gradeOptions, options, uuid, yearOptions } from "@/services/reference";
import { attendanceReport, dashboardSummary, type DashboardSummary } from "@/services/reports";
import { STATUSES, statusOf } from "@/utils/attendance";
import { addDays, formatDate, formatDateTime, formatMonth, formatPercent, formatScore } from "@/utils/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const params = await searchParams;
  const [profile, school, today, { years, year, semester }] = await Promise.all([requireProfile(), getSchool(), getToday(), getPeriod(params)]);
  const isAdmin = profile.role === "administrator";

  if (!year || !semester) {
    return (
      <Card>
        <EmptyState icon={CalendarPlus} title="Mulai dengan membuat tahun ajaran" action={isAdmin && <Button asChild><Link href="/pengaturan/tahun-ajaran">Buat tahun ajaran</Link></Button>}>
          {isAdmin ? "Setelah itu Anda bisa menambahkan kelas, siswa, dan mata pelajaran." : "Administrator sekolah belum membuat tahun ajaran. Dashboard terisi setelah itu selesai."}
        </EmptyState>
      </Card>
    );
  }

  const allClasses = await getClasses(year.id);
  const gradeId = uuid(params, "tingkatan");
  const inGrade = allClasses.filter((c) => !gradeId || c.grade_id === gradeId);
  const classId = inGrade.find((c) => c.id === uuid(params, "kelas"))?.id;
  // Tanggal dijaga tetap di dalam semester yang dipilih.
  const wanted = date(params, "tanggal") ?? today;
  const day = wanted < semester.start_date ? semester.start_date : wanted > semester.end_date ? semester.end_date : wanted;
  const scope = { semester: semester.id, grade: gradeId, classId };
  const from = addDays(day, -20);

  const [s, daily, perClass, assignments] = await Promise.all([
    dashboardSummary({ ...scope, date: day }),
    attendanceReport("hari", { ...scope, from, to: day }),
    attendanceReport("kelas", { ...scope, to: day }),
    getAssignments(semester.id),
  ]);
  const mine = assignments.filter((a) => a.teacher_id === profile.id);
  const homeroom = allClasses.filter((c) => c.homeroom_teacher_id === profile.id);
  const days = daily.slice(-14).map((d) => ({ ...d, label: formatDate(d.key, "short") }));

  return (
    <>
      <PageHeader
        title={`Halo, ${profile.full_name.split(" ")[0]}`}
        description={`${formatDate(day, "day")}. Semester ${semester.name}, tahun ajaran ${year.name}.`}
        actions={<Button asChild variant="accent"><Link href="/absensi"><ScanQrCode /> Mulai absensi</Link></Button>}
      />
      <FilterBar filters={[
        { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester", "tingkatan", "kelas", "tanggal"] },
        { type: "select", name: "semester", label: "Semester", options: options(year.semesters.map((x) => ({ id: x.id, name: x.name ?? "" }))), value: semester.id, resets: ["tanggal"] },
        { type: "select", name: "tingkatan", label: "Tingkatan", options: gradeOptions(allClasses), all: "Semua", resets: ["kelas"] },
        { type: "select", name: "kelas", label: "Kelas", options: options(inGrade), all: "Semua" },
        { type: "date", name: "tanggal", label: "Tanggal", value: day, max: today },
      ]} />

      <Today summary={s} lateCounts={school.late_counts_present} isToday={day === today} />

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border lg:grid-cols-4">
        <Total icon={GraduationCap} label="Total siswa" value={s.students} href="/siswa" />
        <Total icon={UsersRound} label="Total guru" value={s.teachers} href={isAdmin ? "/pengaturan/akun" : undefined} />
        <Total icon={Shapes} label="Total kelas" value={s.classes} href="/kelas" />
        <Total icon={BookOpen} label="Total mata pelajaran" value={s.subjects} href="/mata-pelajaran" />
      </dl>

      <Alerts s={s} isAdmin={isAdmin} />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Kehadiran harian" description="Jumlah catatan absensi per hari, tiga minggu terakhir" />
          <Plot empty={!days.length} text="Grafik muncul setelah ada absensi pada rentang ini."><StatusBars data={days} /></Plot>
        </Card>
        <Card>
          <CardHeader title="Persentase kehadiran" description="Siswa hadir dibanding seluruh catatan per hari" />
          <Plot empty={!days.length} text="Persentase dihitung setelah absensi pertama."><TrendLine data={days.map((d) => ({ label: d.label, value: d.persentase }))} name="Kehadiran" percent color="#059669" /></Plot>
        </Card>
        <Card>
          <CardHeader title="Kehadiran per kelas" description="Rata-rata sepanjang semester ini" />
          <Plot empty={!perClass.length} text="Belum ada kelas yang diabsen semester ini."><HorizontalBars data={perClass.map((c) => ({ label: c.label, value: c.persentase }))} name="Kehadiran" percent /></Plot>
        </Card>
        <Card>
          <CardHeader title="Perkembangan nilai" description="Rata-rata nilai per bulan penilaian" />
          <Plot empty={!s.grade_trend.length} text="Grafik muncul setelah nilai pertama diinput."><TrendLine data={s.grade_trend.map((g) => ({ label: formatMonth(g.month, true), value: g.average }))} name="Rata-rata" /></Plot>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Absensi terbaru" />
          {s.recent.length ? (
            <ul className="divide-y border-t">
              {s.recent.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.full_name}</span><span className="block truncate text-xs text-muted-foreground">{r.class_name}, {formatDateTime(r.recorded_at, school.timezone)}</span></span>
                  <Badge tone={statusOf(r.status).tone}>{statusOf(r.status).label}</Badge>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={ScanQrCode} title="Belum ada absensi" action={<Button asChild size="sm" variant="outline"><Link href="/absensi">Buka absensi</Link></Button>} />}
        </Card>
        <Card>
          <CardHeader title="Kelas yang diajar" />
          {mine.length || homeroom.length ? (
            <ul className="divide-y border-t">
              {homeroom.map((c) => <ClassRow key={c.id} href={`/kelas/${c.id}`} name={c.name} note="Wali kelas" />)}
              {mine.map((a) => <ClassRow key={a.id} href={`/nilai?tahun=${year.id}&semester=${semester.id}&kelas=${a.class_id}&mapel=${a.subject_id}`} name={a.class.name} note={a.subject.name} />)}
            </ul>
          ) : <EmptyState icon={Shapes} title="Belum ada penugasan">{isAdmin ? "Anda tidak ditugaskan mengajar pada semester ini." : "Administrator belum menugaskan kelas kepada Anda semester ini."}</EmptyState>}
        </Card>
        <Card>
          <CardHeader title="Ringkasan akademik" />
          {s.grade_expected ? (
            <dl className="divide-y border-t text-sm">
              <Fact label="Rata-rata nilai" value={formatScore(s.grade_average)} />
              <Fact label="Nilai akhir lengkap" value={`${s.grade_complete} dari ${s.grade_expected}`} />
              <Fact label={`Di bawah KKM ${formatScore(school.passing_grade)}`} value={String(s.below_passing)} />
              <Fact label="Sesi absensi terbuka" value={String(s.open_sessions)} />
            </dl>
          ) : <EmptyState icon={ChartNoAxesColumn} title="Belum ada komponen nilai" action={<Button asChild size="sm" variant="outline"><Link href="/nilai">Atur komponen nilai</Link></Button>} />}
        </Card>
      </div>
    </>
  );
}

/** Kehadiran hari ini sebagai satu pita: bagian dan keseluruhannya terbaca sekaligus. */
function Today({ summary, lateCounts, isToday }: { summary: DashboardSummary; lateCounts: boolean; isToday: boolean }) {
  const t = summary.today;
  const recorded = STATUSES.reduce((a, s) => a + t[s.value], 0);
  const missing = Math.max(0, summary.students - recorded);
  const present = t.hadir + (lateCounts ? t.terlambat : 0);
  const all = recorded + missing;
  return (
    <section aria-label="Kehadiran" className="rounded-xl bg-navy-deep p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold text-navy-soft">{isToday ? "Kehadiran hari ini" : `Kehadiran ${formatDate(summary.date)}`}</h2>
          <p className="tabular mt-1 text-4xl font-extrabold tracking-tight">{recorded ? formatPercent(Math.round((present / recorded) * 1000) / 10) : "Belum diabsen"}</p>
        </div>
        <p className="tabular text-sm text-navy-soft">{recorded} dari {summary.students} siswa sudah tercatat</p>
      </div>
      <div className="mt-5 flex h-4 gap-0.5 overflow-hidden rounded-md bg-[#24406f]" aria-hidden>
        {STATUSES.map((s) => t[s.value] > 0 && <span key={s.value} style={{ width: `${(t[s.value] / all) * 100}%`, background: s.color }} />)}
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-x-4 gap-y-4 sm:grid-cols-6">
        {[...STATUSES.map((s) => ({ label: s.label, color: s.color, n: t[s.value] })), { label: "Belum tercatat", color: "#5673a3", n: missing }].map((x) => (
          <div key={x.label}>
            <dt className="flex items-center gap-2 text-sm text-navy-soft"><span className="size-2.5 rounded-sm" style={{ background: x.color }} aria-hidden />{x.label}</dt>
            <dd className="tabular mt-0.5 text-2xl font-bold">{x.n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Total({ icon: Icon, label, value, href }: { icon: typeof Shapes; label: string; value: number; href?: string }) {
  const body = (
    <>
      <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 text-sky" aria-hidden />{label}</dt>
      <dd className="tabular mt-1 text-2xl font-extrabold text-primary">{value}</dd>
    </>
  );
  return <div className="bg-card">{href ? <Link href={href} className="block px-5 py-4 hover:bg-muted/60">{body}</Link> : <div className="px-5 py-4">{body}</div>}</div>;
}

function Alerts({ s, isAdmin }: { s: DashboardSummary; isAdmin: boolean }) {
  const items = [
    isAdmin && s.pending_accounts > 0 && { text: `${s.pending_accounts} akun guru menunggu persetujuan`, href: "/pengaturan/akun" },
    s.open_sessions > 0 && { text: `${s.open_sessions} sesi absensi belum ditutup`, href: "/absensi" },
    s.without_class > 0 && { text: `${s.without_class} siswa aktif belum punya kelas`, href: "/siswa?kelas=tanpa" },
    s.without_qr > 0 && { text: `${s.without_qr} siswa belum punya kartu QR`, href: "/siswa/kartu" },
  ].filter((x): x is { text: string; href: string } => Boolean(x));
  if (!items.length) return null;
  return (
    <ul aria-label="Perlu perhatian" className="mt-4 flex flex-wrap gap-2">
      {items.map((i) => (
        <li key={i.href}><Link href={i.href} className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm font-semibold text-warning-ink hover:underline"><CircleAlert className="size-4" aria-hidden />{i.text}</Link></li>
      ))}
    </ul>
  );
}

const Plot = ({ empty, text, children }: { empty: boolean; text: string; children: ReactNode }) =>
  empty ? <EmptyState icon={ChartNoAxesColumn} title="Belum ada data">{text}</EmptyState> : <div className="px-4 pb-4">{children}</div>;

const ClassRow = ({ href, name, note }: { href: string; name: string; note: string }) => (
  <li><Link href={href} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-muted/60"><span className="font-semibold">{name}</span><span className="text-muted-foreground">{note}</span></Link></li>
);
const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between gap-3 px-5 py-3"><dt className="text-muted-foreground">{label}</dt><dd className="tabular font-bold">{value}</dd></div>
);
