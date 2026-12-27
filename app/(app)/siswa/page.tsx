import { FileUp, GraduationCap, QrCode } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { getClasses, getPeriod, gradeOptions, options, pageNumber, str, uuid, yearOptions } from "@/services/reference";
import { listStudents, PAGE_SIZE } from "@/services/students";
import { STUDENT_STATUS } from "@/utils/student-import";
import { ExportStudents } from "./export-students";
import { AddStudent, StudentActions } from "./student-actions";

export const metadata: Metadata = { title: "Data siswa" };

export default async function StudentsPage({ searchParams }: PageProps<"/siswa">) {
  const params = await searchParams;
  const [profile, { years, year }] = await Promise.all([requireProfile(), getPeriod(params)]);
  const isAdmin = profile.role === "administrator";
  if (!year) return <NoYear isAdmin={isAdmin} />;

  const gradeId = uuid(params, "tingkatan");
  const page = pageNumber(params);
  const [classes, { rows, total }] = await Promise.all([
    getClasses(year.id),
    listStudents({ yearId: year.id, q: str(params, "q"), gradeId, classId: uuid(params, "kelas"), unassigned: str(params, "kelas") === "tanpa", status: str(params, "status") }, page),
  ]);
  const classOptions = classes.map((c) => ({ id: c.id, name: c.name, grade: c.grade.name }));
  const filtered = ["q", "tingkatan", "kelas", "status"].some((k) => str(params, k));

  return (
    <>
      <PageHeader
        title="Data siswa" description={isAdmin ? `Penempatan kelas untuk tahun ajaran ${year.name}.` : `Siswa di kelas yang ditugaskan kepada Anda, tahun ajaran ${year.name}.`}
        actions={<>
          <ExportStudents disabled={!total} />
          <Button asChild variant="outline"><Link href={`/siswa/kartu?tahun=${year.id}`}><QrCode /> Kartu QR</Link></Button>
          {isAdmin && <><Button asChild variant="outline"><Link href="/siswa/impor"><FileUp /> Impor</Link></Button><AddStudent classes={classOptions} yearName={year.name} /></>}
        </>}
      />
      <FilterBar filters={[
        { type: "search", name: "q", label: "Cari siswa", placeholder: "Nama, NIS, atau NISN" },
        { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["tingkatan", "kelas"] },
        { type: "select", name: "tingkatan", label: "Tingkatan", options: gradeOptions(classes), all: "Semua", resets: ["kelas"] },
        { type: "select", name: "kelas", label: "Kelas", all: "Semua", options: [...options(classes.filter((c) => !gradeId || c.grade_id === gradeId)), ...(isAdmin ? [{ value: "tanpa", label: "Belum ditempatkan" }] : [])] },
        { type: "select", name: "status", label: "Status", options: [...STUDENT_STATUS], all: "Semua" },
      ]} />
      <Card>
        {rows.length ? (
          <>
            <Table>
              <THead><tr><Th>Nama</Th><Th>NIS</Th><Th className="hidden md:table-cell">NISN</Th><Th className="hidden sm:table-cell">L/P</Th><Th>Kelas</Th><Th className="hidden sm:table-cell">Status</Th>{isAdmin && <Th><span className="sr-only">Tindakan</span></Th>}</tr></THead>
              <TBody>
                {rows.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/40">
                    <Td className="min-w-44 font-semibold"><Link href={`/siswa/${s.id}`} className="hover:text-sky hover:underline">{s.full_name}</Link></Td>
                    <Td>{s.nis}</Td>
                    <Td className="hidden md:table-cell">{s.nisn ?? "-"}</Td>
                    <Td className="hidden sm:table-cell">{s.gender}</Td>
                    <Td>{s.class_name ?? <span className="text-muted-foreground">Belum ada</span>}</Td>
                    <Td className="hidden sm:table-cell"><Badge tone={s.status === "aktif" ? "green" : "neutral"}>{STUDENT_STATUS.find((x) => x.value === s.status)?.label}</Badge></Td>
                    {isAdmin && <Td className="text-right"><StudentActions student={s} classId={s.class_id} classes={classOptions} yearName={year.name} /></Td>}
                  </tr>
                ))}
              </TBody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} />
          </>
        ) : (
          <EmptyState icon={GraduationCap} title={filtered || page > 1 ? "Tidak ada siswa yang cocok" : "Belum ada siswa"} action={isAdmin && !filtered && <Button asChild variant="outline"><Link href="/siswa/impor"><FileUp /> Impor dari Excel</Link></Button>}>
            {filtered || page > 1 ? "Ubah kata kunci atau filternya." : isAdmin ? "Tambahkan satu per satu, atau impor sekaligus dari Excel atau CSV." : "Siswa muncul setelah administrator menugaskan kelas kepada Anda."}
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function NoYear({ isAdmin }: { isAdmin: boolean }) {
  return (
    <Card><EmptyState title="Tahun ajaran belum dibuat" action={isAdmin && <Button asChild><Link href="/pengaturan/tahun-ajaran">Buat tahun ajaran</Link></Button>}>Data siswa ditempatkan per tahun ajaran, jadi langkah itu perlu lebih dulu.</EmptyState></Card>
  );
}
