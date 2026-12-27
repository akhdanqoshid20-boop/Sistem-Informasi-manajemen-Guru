import { Shapes } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getClasses, getLevels, getPeriod, teacherNames, yearOptions } from "@/services/reference";
import { AddClasses, AddGrade, AddLevel, ClassMenu, GradeMenu, LevelMenu } from "./structure-forms";

export const metadata: Metadata = { title: "Tingkatan dan kelas" };

export default async function ClassesPage({ searchParams }: PageProps<"/kelas">) {
  const [profile, { years, year }, levels, names] = await Promise.all([requireProfile(), getPeriod(await searchParams), getLevels(), teacherNames()]);
  const isAdmin = profile.role === "administrator";
  const classes = year ? await getClasses(year.id) : [];
  const counts = new Map<string, number>();
  if (classes.length) {
    const db = await createClient();
    const rows = unwrap(await db.from("classes").select("id, class_enrollments(count)").eq("academic_year_id", year!.id));
    rows.forEach((r) => counts.set(r.id, (r.class_enrollments as unknown as { count: number }[])[0]?.count ?? 0));
  }
  const teachers = [...names].map(([id, name]) => ({ id, name }));
  const grades = levels.flatMap((l) => l.grades.map((g) => ({ id: g.id, name: g.name, level: l.name })));
  const visible = levels.map((l) => ({ ...l, grades: l.grades.filter((g) => isAdmin || classes.some((c) => c.grade_id === g.id)) })).filter((l) => isAdmin || l.grades.length);

  return (
    <>
      <PageHeader title="Tingkatan dan kelas" description={isAdmin ? "Susun jenjang, tingkatan, lalu rombongan belajar. Jumlahnya bebas." : "Kelas yang menjadi tanggung jawab Anda."}
        actions={isAdmin && <><AddLevel /><AddGrade levels={levels} /></>} />
      {year && <FilterBar filters={[{ type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id }]} />}
      {!year && <Card className="mb-4"><EmptyState title="Tahun ajaran belum dibuat" action={isAdmin && <Button asChild><Link href="/pengaturan/tahun-ajaran">Buat tahun ajaran</Link></Button>}>Kelas dibuat per tahun ajaran.</EmptyState></Card>}
      {!visible.length ? (
        <Card><EmptyState icon={Shapes} title={isAdmin ? "Belum ada jenjang" : "Belum ada kelas untuk Anda"}>{isAdmin ? "Mulai dari jenjang, misalnya SMA. Lalu tambahkan tingkatan 10, 11, 12, dan kelas di dalamnya." : "Administrator belum menugaskan kelas kepada Anda pada tahun ajaran ini."}</EmptyState></Card>
      ) : visible.map((level) => (
        <section key={level.id} className="mb-8">
          <div className="mb-3 flex items-center gap-2"><h2 className="text-lg font-bold">{level.name}</h2>{isAdmin && <LevelMenu level={level} />}</div>
          {!level.grades.length && <p className="text-sm text-muted-foreground">Belum ada tingkatan di jenjang ini.</p>}
          <div className="divide-y rounded-xl border bg-card">
            {level.grades.map((g) => {
              const list = classes.filter((c) => c.grade_id === g.id);
              return (
                <div key={g.id} className="grid gap-4 p-5 md:grid-cols-[11rem_1fr]">
                  <div className="flex items-start justify-between gap-2 md:block">
                    <h3 className="font-bold">Tingkatan {g.name}</h3>
                    <p className="text-sm text-muted-foreground">{list.length} kelas</p>
                    {isAdmin && <div className="flex gap-1 md:mt-2">{year && <AddClasses grade={g} yearId={year.id} />}<GradeMenu grade={g} levels={levels} /></div>}
                  </div>
                  {list.length ? (
                    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {list.map((c) => (
                        <li key={c.id} className="relative rounded-lg border p-4 hover:border-sky">
                          <div className="flex items-start justify-between gap-2">
                            <Link href={`/kelas/${c.id}`} className="text-lg font-extrabold text-primary after:absolute after:inset-0">{c.name}</Link>
                            <span className="relative z-10 flex items-center gap-1">{!c.is_active && <Badge>Nonaktif</Badge>}{isAdmin && <ClassMenu item={c} teachers={teachers} grades={grades} />}</span>
                          </div>
                          <p className="mt-1 text-sm">{counts.get(c.id) ?? 0} siswa</p>
                          <p className="truncate text-sm text-muted-foreground">Wali: {c.homeroom_teacher_id ? names.get(c.homeroom_teacher_id) ?? "Akun nonaktif" : "belum ditentukan"}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-sm text-muted-foreground">Belum ada kelas pada tahun ajaran ini.</p>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
