"use client";

import type { ReactNode } from "react";
import { FormDialog } from "@/components/shared/form-dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import type { Tables } from "@/types/database";
import { STUDENT_STATUS } from "@/utils/student-import";
import { saveStudent } from "./actions";

export type ClassOption = { id: string; name: string; grade: string };

export function StudentForm({ student, classId, classes, yearName, trigger }: {
  student?: Tables<"students">; classId?: string | null; classes: ClassOption[]; yearName: string; trigger: (open: () => void) => ReactNode;
}) {
  const groups = [...new Set(classes.map((c) => c.grade))];
  return (
    <FormDialog
      trigger={trigger} title={student ? "Edit siswa" : "Tambah siswa"} className="sm:max-w-2xl"
      success={student ? "Data siswa diperbarui." : "Siswa ditambahkan."}
      action={(v) => saveStudent({ ...v, id: student?.id ?? "" })}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="NIS" required>{(p) => <Input {...p} name="nis" defaultValue={student?.nis} maxLength={30} autoComplete="off" />}</Field>
        <Field label="NISN" hint="Opsional, 10 angka">{(p) => <Input {...p} name="nisn" inputMode="numeric" pattern="\d{10}" title="10 angka" defaultValue={student?.nisn ?? ""} autoComplete="off" />}</Field>
        <Field label="Nama lengkap" required className="sm:col-span-2">{(p) => <Input {...p} name="full_name" defaultValue={student?.full_name} maxLength={150} autoComplete="off" />}</Field>
        <Field label="Jenis kelamin" required>{(p) => (
          <Select {...p} name="gender" defaultValue={student?.gender ?? ""}><option value="" disabled>Pilih</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></Select>
        )}</Field>
        <Field label={`Kelas ${yearName}`}>{(p) => (
          <Select {...p} name="class_id" defaultValue={classId ?? ""}>
            <option value="">{classId ? "Biarkan di kelas sekarang" : "Belum ditempatkan"}</option>
            {groups.map((g) => <optgroup key={g} label={`Tingkatan ${g}`}>{classes.filter((c) => c.grade === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
          </Select>
        )}</Field>
        <Field label="Tempat lahir">{(p) => <Input {...p} name="birth_place" defaultValue={student?.birth_place ?? ""} maxLength={80} />}</Field>
        <Field label="Tanggal lahir">{(p) => <Input {...p} type="date" name="birth_date" defaultValue={student?.birth_date ?? ""} />}</Field>
        <Field label="Alamat" className="sm:col-span-2">{(p) => <Textarea {...p} name="address" defaultValue={student?.address ?? ""} maxLength={300} />}</Field>
        <Field label="Nomor telepon">{(p) => <Input {...p} type="tel" name="phone" defaultValue={student?.phone ?? ""} maxLength={30} autoComplete="off" />}</Field>
        <Field label="Email">{(p) => <Input {...p} type="email" name="email" defaultValue={student?.email ?? ""} autoComplete="off" />}</Field>
        <Field label="Status">{(p) => <Select {...p} name="status" defaultValue={student?.status ?? "aktif"}>{STUDENT_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>}</Field>
      </div>
    </FormDialog>
  );
}
