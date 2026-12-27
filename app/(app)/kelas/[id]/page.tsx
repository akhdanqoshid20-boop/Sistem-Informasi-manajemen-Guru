import { ArrowLeft, BookOpen, ClipboardList, GraduationCap, QrCode, SquarePen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getYears, isUuid, teacherNames } from "@/services/reference";
import { attendanceReport } from "@/services/reports";
import { listStudents } from "@/services/students";
import { formatPercent } from "@/utils/format";
import { EnrollDialog } from "./enroll-dialog";

export const metadata: Metadata = { title: "Detail kelas" };

export default async function ClassPage({ params }: PageProps<"/kelas/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const db = await createClient();
  const [profile, { data: item, error }, names, years] = await Promise.all([
    requireProfile(), db.from("classes").select("*, grade:grades(name), year:academic_years(name)").eq("id", id).maybeSingle(), teacherNames(), getYears(),
  ]);
  if (error) throw error;
  if (!item) notFound();
  const isAdmin = profile.role === "administrator";
  const [{ rows: students }, assignments, attendance] = await Promise.all([
    listStudents({ yearId: item.academic_year_id, classId: id }),
    db.from("teacher_assignments").select("id, teacher_id, subject:subjects(name, code), semester:semesters(name, term)").eq("class_id", id).then(unwrap),
    attendanceReport("siswa", { classId: id }),
  ]);
  const pct = new Map(attendance.map((a) => [a.key, a.persentase]));
  const q = `tahun=${item.academic_year_id}&kelas=${id}`;

  return (
    <>
      <Link href={`/kelas?tahun=${item.academic_year_id}`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Tingkatan dan kelas</Link>
      <PageHeader title={<>Kelas {item.name} {!item.is_active && <Badge className="align-middle">Nonaktif</Badge>}</>}
        description={`Tingkatan ${item.grade.name}, tahun ajaran ${item.year.name}. Wali kelas: ${item.homeroom_teacher_id ? names.get(item.homeroom_teacher_id) ?? "akun nonaktif" : "belum ditentukan"}.`}
        actions={<>
          {(isAdmin || item.homeroom_teacher_id === profile.id) && <Button asChild variant="outline"><Link href={`/siswa/kartu?${q}`}><QrCode /> Kartu QR</Link></Button>}
          <Button asChild variant="outline"><Link href={`/rekap-kehadiran?${q}`}><ClipboardList /> Rekap</Link></Button>
          <Button asChild variant="outline"><Link href={`/nilai?${q}`}><SquarePen /> Nilai</Link></Button>
          {isAdmin && <EnrollDialog classId={id} className={item.name} yearId={item.academic_year_id} years={years.map((y) => ({ id: y.id, name: y.name }))} />}
        </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardHeader title={`${students.length} siswa`} />
          {students.length ? (
            <Table><THead><tr><Th className="w-12">No</Th><Th>Nama</Th><Th>NIS</Th><Th>L/P</Th><Th className="text-right">Kehadiran</Th></tr></THead>
              <TBody>{students.map((s, i) => (
                <tr key={s.id} className="hover:bg-muted/40"><Td className="text-muted-foreground">{i + 1}</Td><Td className="font-semibold"><Link className="hover:text-sky hover:underline" href={`/siswa/${s.id}`}>{s.full_name}</Link>{s.status !== "aktif" && <Badge className="ml-2">{s.status}</Badge>}</Td><Td>{s.nis}</Td><Td>{s.gender}</Td><Td className="text-right">{formatPercent(pct.get(s.id))}</Td></tr>
              ))}</TBody></Table>
          ) : <EmptyState icon={GraduationCap} title="Belum ada siswa di kelas ini">{isAdmin && "Tekan Masukkan siswa, atau impor dari Excel di menu Data Siswa."}</EmptyState>}
        </Card>
        <Card>
          <CardHeader title="Guru pengampu" />
          {assignments.length ? (
            <ul className="divide-y border-t text-sm">{[...assignments].sort((a, b) => a.semester.term - b.semester.term || a.subject.name.localeCompare(b.subject.name)).map((a) => (
              <li key={a.id} className="px-5 py-3"><p className="font-semibold">{a.subject.name}</p><p className="text-muted-foreground">{names.get(a.teacher_id) ?? "Akun nonaktif"}, semester {a.semester.name}</p></li>
            ))}</ul>
          ) : <EmptyState icon={BookOpen} title="Belum ada pengampu" action={isAdmin && <Button asChild size="sm" variant="outline"><Link href="/mata-pelajaran">Atur penugasan</Link></Button>} />}
        </Card>
      </div>
    </>
  );
}
