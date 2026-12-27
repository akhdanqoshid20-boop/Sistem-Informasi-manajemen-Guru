import { SquarePen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { getGradeContext } from "@/services/grade-context";
import { getGradeSheet } from "@/services/grades";
import { getPredicates, getSchool, getToday, options, str, yearOptions } from "@/services/reference";
import { GradeSheet } from "./grade-sheet";

export const metadata: Metadata = { title: "Pengolahan nilai" };

export default async function GradesPage({ searchParams }: PageProps<"/nilai">) {
  const params = await searchParams;
  const profile = await requireProfile();
  const [ctx, school, predicates, today] = await Promise.all([getGradeContext(params, profile, "tulis"), getSchool(), getPredicates(), getToday()]);
  if (!ctx) return <Card><EmptyState title="Tahun ajaran belum dibuat">Nilai dicatat per semester. Administrator perlu membuat tahun ajaran dulu.</EmptyState></Card>;
  const { years, year, semester, classes, cls, subjects, subject, isAdmin } = ctx;
  const sheet = cls && subject ? await getGradeSheet({ yearId: year.id, classId: cls.id, subjectId: subject.id, semesterId: semester.id }) : null;

  return (
    <>
      <PageHeader title="Pengolahan nilai" description="Tentukan komponen dan bobotnya, isi nilai, lalu nilai akhir dihitung otomatis."
        actions={cls && subject && <Button asChild variant="outline"><Link href={`/laporan?tahun=${year.id}&semester=${semester.id}&kelas=${cls.id}&mapel=${subject.id}`}>Lihat laporan</Link></Button>} />
      <FilterBar filters={[
        { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester", "kelas", "mapel"] },
        { type: "select", name: "semester", label: "Semester", options: options(year.semesters.map((s) => ({ id: s.id, name: s.name ?? "" }))), value: semester.id, resets: ["kelas", "mapel"] },
        { type: "select", name: "kelas", label: "Kelas", options: options(classes), value: cls?.id, resets: ["mapel"] },
        { type: "select", name: "mapel", label: "Mata pelajaran", options: options(subjects), value: subject?.id },
        { type: "search", name: "q", label: "Cari siswa", placeholder: "Nama atau NIS" },
      ]} />
      {cls && subject && sheet ? (
        <GradeSheet key={`${cls.id}-${subject.id}-${semester.id}`} ids={{ class_id: cls.id, subject_id: subject.id, semester_id: semester.id }} title={`${subject.name}, kelas ${cls.name}`}
          components={sheet.components} students={sheet.students} predicates={predicates} passing={school.passing_grade} today={today} query={str(params, "q")} />
      ) : (
        <Card><EmptyState icon={SquarePen} title="Belum ada mata pelajaran untuk dinilai" action={isAdmin && <Button asChild variant="outline"><Link href="/mata-pelajaran">Atur penugasan guru</Link></Button>}>
          {isAdmin ? "Tugaskan guru ke mata pelajaran dan kelas pada semester ini lebih dulu." : "Administrator belum menugaskan mata pelajaran kepada Anda pada semester ini."}
        </EmptyState></Card>
      )}
    </>
  );
}
