import type { Metadata } from "next";
import { SaveForm } from "@/components/shared/save-form";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { getSchool } from "@/services/reference";
import { saveSchool } from "../actions";

export const metadata: Metadata = { title: "Profil sekolah" };

export default async function SchoolPage() {
  const s = await getSchool();
  return (
    <Card className="max-w-3xl p-5 sm:p-6">
      <SaveForm action={saveSchool} success="Profil sekolah disimpan.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Nama sekolah" name="name" value={s.name} required wide hint="Tampil di bagian atas aplikasi, kartu QR, dan kop laporan" />
          <Row label="NPSN" name="npsn" value={s.npsn} hint="8 angka" />
          <Row label="Telepon" name="phone" value={s.phone} />
          <Row label="Email" name="email" value={s.email} type="email" />
          <Row label="Situs web" name="website" value={s.website} />
          <Field label="Alamat" className="sm:col-span-2">{(p) => <Textarea {...p} name="address" defaultValue={s.address ?? ""} maxLength={300} />}</Field>
          <Row label="Nama kepala sekolah" name="principal_name" value={s.principal_name} hint="Untuk tanda tangan di laporan PDF" />
          <Row label="NIP kepala sekolah" name="principal_nip" value={s.principal_nip} />
          <Field label="Zona waktu" hint="Menentukan tanggal dan jam absensi">{(p) => <Select {...p} name="timezone" defaultValue={s.timezone}><option value="Asia/Jakarta">WIB</option><option value="Asia/Makassar">WITA</option><option value="Asia/Jayapura">WIT</option></Select>}</Field>
          <Checkbox className="sm:col-span-2" name="late_counts_present" defaultChecked={s.late_counts_present} label="Terlambat dihitung hadir" hint="Memengaruhi persentase kehadiran di semua rekap." />
        </div>
      </SaveForm>
    </Card>
  );
}

function Row({ label, name, value, hint, type, required, wide }: { label: string; name: string; value: string | null; hint?: string; type?: string; required?: boolean; wide?: boolean }) {
  return <Field label={label} hint={hint} required={required} className={wide ? "sm:col-span-2" : undefined}>{(p) => <Input {...p} name={name} type={type} defaultValue={value ?? ""} maxLength={150} />}</Field>;
}
