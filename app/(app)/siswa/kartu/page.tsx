import { QrCode, Shapes } from "lucide-react";
import type { Metadata } from "next";
import { FilterBar } from "@/components/shared/filter-bar";
import { QrCard } from "@/components/shared/qr-card";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { getQrCodes } from "@/services/qr";
import { getClasses, getPeriod, getSchool, options, uuid, yearOptions } from "@/services/reference";
import { listStudents } from "@/services/students";
import { GenerateButton, PrintButton } from "./card-buttons";

export const metadata: Metadata = { title: "Kartu QR" };

export default async function CardsPage({ searchParams }: PageProps<"/siswa/kartu">) {
  const params = await searchParams;
  const [profile, school, { years, year }] = await Promise.all([requireProfile(), getSchool(), getPeriod(params)]);
  const all = year ? await getClasses(year.id) : [];
  // Token QR hanya terbuka untuk admin dan wali kelas; RLS menegakkan aturan yang sama.
  const classes = profile.role === "administrator" ? all : all.filter((c) => c.homeroom_teacher_id === profile.id);
  const current = classes.find((c) => c.id === uuid(params, "kelas")) ?? classes[0];
  const students = year && current ? (await listStudents({ yearId: year.id, classId: current.id, status: "aktif" })).rows : [];
  const codes = await getQrCodes(students.map((s) => s.id));
  const missing = students.filter((s) => !codes.has(s.id));
  const ready = students.filter((s) => codes.has(s.id));

  return (
    <>
      <div className="no-print">
        <PageHeader title="Kartu QR siswa" description="Cetak di kertas A4, delapan kartu per lembar. Isi QR hanya kode acak, tanpa data pribadi."
          actions={current && <>{missing.length > 0 && <GenerateButton ids={missing.map((s) => s.id)} />}<PrintButton disabled={!ready.length} /></>} />
        {classes.length > 0 && year && <FilterBar filters={[
          { type: "select", name: "tahun", label: "Tahun ajaran", options: yearOptions(years), value: year.id, resets: ["kelas"] },
          { type: "select", name: "kelas", label: "Kelas", options: options(classes), value: current?.id },
        ]} />}
      </div>
      {!current ? <Card><EmptyState icon={Shapes} title="Tidak ada kelas untuk dicetak">{profile.role === "administrator" ? "Tambahkan kelas dulu di menu Tingkatan & Kelas." : "Kartu QR hanya bisa dibuka oleh wali kelas dan administrator."}</EmptyState></Card>
        : !students.length ? <Card><EmptyState icon={QrCode} title={`Kelas ${current.name} belum punya siswa aktif`} /></Card>
        : !ready.length ? <Card><EmptyState icon={QrCode} title={`${missing.length} siswa belum punya QR`}>Tekan Buat QR untuk membuatnya sekaligus satu kelas.</EmptyState></Card>
        : (
          <div className="flex flex-wrap gap-4 print:gap-[4mm]">
            {ready.map((s) => <QrCard key={s.id} svg={codes.get(s.id)!.svg} name={s.full_name} nis={s.nis} className={current.name} school={school.name} />)}
          </div>
        )}
    </>
  );
}
