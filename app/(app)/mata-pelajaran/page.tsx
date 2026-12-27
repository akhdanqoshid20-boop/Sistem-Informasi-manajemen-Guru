import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { getAssignments, getClasses, getLevels, getPeriod, getSubjects, options, str, teacherNames, uuid, yearOptions } from "@/services/reference";
import { AddSubject, AssignButton, RemoveAssignment, SubjectMenu } from "./subject-forms";

export const metadata: Metadata = { title: "Mata pelajaran" };

export default async function SubjectsPage({ searchParams }: PageProps<"/mata-pelajaran">) {
  const params = await searchParams;
  const [profile, { years, year, semester }, subjects, names, levels] = await Promise.all([requireProfile(), getPeriod(params), getSubjects(), teacherNames(), getLevels()]);
  const isAdmin = profile.role === "administrator";
  const [classes, assignments] = await Promise.all([year ? getClasses(year.id) : [], semester ? getAssignments(semester.id) : []]);
  const grades = levels.flatMap((l) => l.grades);
  const q = str(params, "q").toLowerCase(), gradeId = uuid(params, "tingkatan"), teacherId = uuid(params, "guru");
  const list = subjects.filter((s) =>
    (!q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)) && (!gradeId || !s.grade_id || s.grade_id === gradeId)
    && (!teacherId || assignments.some((a) => a.subject_id === s.id && a.teacher_id === teacherId))
    && (isAdmin || assignments.some((a) => a.subject_id === s.id)));
  const teachers = [...names].map(([id, name]) => ({ id, name }));

  return (
    <>
      <PageHeader title="Mata pelajaran" description={isAdmin ? "Atur mata pelajaran, guru pengampu, dan kelas yang diajar." : "Mata pelajaran di kelas Anda beserta pengampunya."} actions={isAdmin && <AddSubject grades={grades} />} />
      <FilterBar filters={[
        { type: "search", name: "q", label: "Cari", placeholder: "Nama atau kode" },
        ...(year && semester ? [
          { type: "select" as const, name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["semester"] },
          { type: "select" as const, name: "semester", label: "Semester", options: options(year.semesters.map((s) => ({ id: s.id, name: s.name ?? "" }))), value: semester.id },
        ] : []),
        { type: "select", name: "tingkatan", label: "Tingkatan", options: options(grades), all: "Semua" },
        ...(isAdmin ? [{ type: "select" as const, name: "guru", label: "Guru", options: options(teachers), all: "Semua" }] : []),
      ]} />
      <Card>
        {!list.length ? <EmptyState icon={BookOpen} title={subjects.length && isAdmin ? "Tidak ada yang cocok" : "Belum ada mata pelajaran"}>{isAdmin ? "Tambahkan mata pelajaran, lalu tugaskan guru ke kelasnya." : "Mata pelajaran muncul setelah administrator mengatur penugasan."}</EmptyState> : (
          <ul className="divide-y">
            {list.map((s) => {
              const rows = assignments.filter((a) => a.subject_id === s.id);
              const byTeacher = [...new Set(rows.map((r) => r.teacher_id))].sort((a, b) => (names.get(a) ?? "").localeCompare(names.get(b) ?? ""));
              return (
                <li key={s.id} className="grid gap-3 p-5 md:grid-cols-[16rem_minmax(0,1fr)_auto]">
                  <div>
                    <h2 className="font-bold">{s.name}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">{s.code}, {s.grade ? `tingkatan ${s.grade.name}` : "semua tingkatan"}</p>
                    {!s.is_active && <Badge className="mt-1">Nonaktif</Badge>}
                  </div>
                  <div className="space-y-2.5">
                    {!byTeacher.length && <p className="text-sm text-muted-foreground">Belum ada pengampu semester ini.</p>}
                    {byTeacher.map((t) => (
                      <div key={t} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="mr-1 font-medium">{names.get(t) ?? "Akun nonaktif"}</span>
                        {rows.filter((r) => r.teacher_id === t).sort((a, b) => a.class.name.localeCompare(b.class.name, "id", { numeric: true })).map((r) => (
                          <span key={r.id} className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 font-semibold text-secondary-foreground">
                            <Link href={`/kelas/${r.class_id}`} className="hover:underline">{r.class.name}</Link>
                            {isAdmin && <RemoveAssignment id={r.id} label={`${names.get(t) ?? "guru ini"} dari ${s.name} kelas ${r.class.name}`} />}
                          </span>
                        ))}
                      </div>
                    ))}
                  </div>
                  {isAdmin && <div className="flex items-start gap-1">
                    {year && semester && s.is_active && <AssignButton subject={{ id: s.id, name: s.name }} teachers={teachers} semesterId={semester.id} yearId={year.id} semesterName={`${semester.name} ${year.name}`}
                      classes={classes.filter((c) => c.is_active && (!s.grade_id || c.grade_id === s.grade_id)).map((c) => ({ id: c.id, name: c.name }))} />}
                    <SubjectMenu subject={s} grades={grades} />
                  </div>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
