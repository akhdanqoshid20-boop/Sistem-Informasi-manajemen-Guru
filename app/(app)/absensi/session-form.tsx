"use client";

import { ScanQrCode } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import { useFilters } from "@/hooks/use-filters";
import { openSession } from "./actions";

type Props = {
  today: string; years: { id: string; name: string }[]; yearId: string; semesters: { id: string; start: string; end: string }[];
  classes: { id: string; name: string; gradeId: string; gradeName: string; homeroom: boolean }[];
  subjects: { id: string; name: string; gradeId: string | null }[];
  /** null untuk admin: semua mata pelajaran boleh. */
  assignments: { classId: string; subjectId: string }[] | null;
};

export function SessionForm({ today, years, yearId, semesters, classes, subjects, assignments }: Props) {
  const router = useRouter();
  const { set } = useFilters();
  const { pending, run } = useAction();
  const grades = [...new Map(classes.map((c) => [c.gradeId, c.gradeName]))];
  const [grade, setGrade] = useState(grades[0]?.[0] ?? "");
  const inGrade = classes.filter((c) => c.gradeId === grade);
  const [classId, setClassId] = useState(inGrade[0]?.id ?? "");
  const cls = classes.find((c) => c.id === classId);
  const allowed = subjects.filter((s) => (!s.gradeId || s.gradeId === cls?.gradeId) && (!assignments || cls?.homeroom || assignments.some((a) => a.classId === classId && a.subjectId === s.id)));
  const min = semesters[0]?.start, end = semesters.at(-1)?.end ?? today;
  const max = end < today ? end : today;

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.currentTarget));
      run(() => openSession({ ...values, class_id: classId }), { refresh: false, onSuccess: (id) => router.push(`/absensi/${id}`) });
    }}>
      <Field label="Tahun ajaran">{(p) => <Select {...p} value={yearId} onChange={(e) => set({ tahun: e.target.value })}>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</Select>}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tingkatan">{(p) => <Select {...p} value={grade} onChange={(e) => { setGrade(e.target.value); setClassId(classes.find((c) => c.gradeId === e.target.value)?.id ?? ""); }}>{grades.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select>}</Field>
        <Field label="Kelas" required>{(p) => <Select {...p} value={classId} onChange={(e) => setClassId(e.target.value)}>{inGrade.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
      </div>
      <Field label="Mata pelajaran" hint="Kosongkan untuk absensi harian kelas">{(p) => <Select {...p} name="subject_id" key={classId} defaultValue=""><option value="">Absensi harian</option>{allowed.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tanggal" required>{(p) => <Input {...p} type="date" name="date" defaultValue={max} min={min} max={max} />}</Field>
        <Field label="Nama sesi" required>{(p) => <Input {...p} name="name" defaultValue="Pagi" list="nama-sesi" maxLength={60} />}</Field>
        <datalist id="nama-sesi"><option value="Pagi" /><option value="Siang" /><option value="Jam ke-1" /><option value="Jam ke-2" /><option value="Jam ke-3" /></datalist>
      </div>
      <Field label="Batas terlambat" hint="Scan setelah jam ini tercatat Terlambat. Boleh kosong.">{(p) => <Input {...p} type="time" name="late_after" />}</Field>
      <Checkbox name="require_confirmation" label="Periksa wajah sebelum mencatat" hint="Setiap scan menunggu Anda menekan Benar, supaya kartu titipan ketahuan." />
      <Button type="submit" variant="accent" size="lg" className="w-full" pending={pending} disabled={!classId}>{!pending && <ScanQrCode />} Mulai absensi</Button>
    </form>
  );
}
