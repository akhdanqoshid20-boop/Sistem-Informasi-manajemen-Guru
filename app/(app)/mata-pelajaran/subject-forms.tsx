"use client";

import { Ellipsis, Pencil, Plus, Trash2, UserPlus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ConfirmButton } from "@/components/shared/confirm";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Menu, MenuItem } from "@/components/ui/menu";
import { useAction } from "@/hooks/use-action";
import type { Tables } from "@/types/database";
import { assignTeacher, deleteSubject, removeAssignment, saveSubject } from "./actions";

type Opt = { id: string; name: string };

function SubjectForm({ subject, grades, trigger }: { subject?: Tables<"subjects">; grades: Opt[]; trigger: (open: () => void) => ReactNode }) {
  return (
    <FormDialog trigger={trigger} title={subject ? "Edit mata pelajaran" : "Tambah mata pelajaran"} action={(v) => saveSubject({ ...v, id: subject?.id ?? "" })}>
      <Field label="Kode" required hint="Contoh: MTK atau MTK-10">{(p) => <Input {...p} name="code" defaultValue={subject?.code} maxLength={20} className="uppercase" autoComplete="off" />}</Field>
      <Field label="Nama mata pelajaran" required>{(p) => <Input {...p} name="name" defaultValue={subject?.name} maxLength={100} autoComplete="off" />}</Field>
      <Field label="Tingkatan">{(p) => <Select {...p} name="grade_id" defaultValue={subject?.grade_id ?? ""}><option value="">Semua tingkatan</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}</Field>
      {subject && <Checkbox name="is_active" defaultChecked={subject.is_active} label="Aktif" hint="Yang nonaktif tidak bisa ditugaskan lagi, tapi nilainya tetap tersimpan." />}
    </FormDialog>
  );
}
export const AddSubject = ({ grades }: { grades: Opt[] }) => <SubjectForm grades={grades} trigger={(o) => <Button onClick={o}><Plus /> Tambah mata pelajaran</Button>} />;

export const SubjectMenu = ({ subject, grades }: { subject: Tables<"subjects">; grades: Opt[] }) => (
  <SubjectForm subject={subject} grades={grades} trigger={(edit) => (
    <ConfirmButton title={`Hapus ${subject.name}?`} description="Hanya bisa dihapus kalau belum pernah dipakai." confirmLabel="Hapus" success="Mata pelajaran dihapus." onConfirm={() => deleteSubject(subject.id)}
      trigger={(remove) => (
        <Menu trigger={<Button variant="ghost" size="iconSm" aria-label={`Tindakan untuk ${subject.name}`}><Ellipsis /></Button>}>
          <MenuItem onSelect={edit}><Pencil /> Edit</MenuItem><MenuItem danger onSelect={remove}><Trash2 /> Hapus</MenuItem>
        </Menu>
      )} />
  )} />
);

export const RemoveAssignment = ({ id, label }: { id: string; label: string }) => (
  <ConfirmButton title="Cabut penugasan ini?" description={`Melepas ${label}. Nilai dan absensi yang sudah ada tetap tersimpan, tapi guru tidak bisa mengubahnya lagi.`} confirmLabel="Cabut" success="Penugasan dicabut."
    onConfirm={() => removeAssignment(id)} trigger={(open) => <button type="button" onClick={open} aria-label={`Lepas ${label}`} className="-mr-1 rounded p-0.5 hover:bg-white"><X className="size-3.5" /></button>} />
);

export function AssignButton({ subject, teachers, classes, semesterId, yearId, semesterName }: { subject: Opt; teachers: Opt[]; classes: Opt[]; semesterId: string; yearId: string; semesterName: string }) {
  const [open, setOpen] = useState(false);
  const [teacher, setTeacher] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const { pending, run } = useAction();
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => { setTeacher(""); setPicked([]); setOpen(true); }}><UserPlus /> Tugaskan guru</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Tugaskan guru ${subject.name}`} description={`Semester ${semesterName}`}>
        <div className="space-y-4">
          <Field label="Guru" required>{(p) => <Select {...p} value={teacher} onChange={(e) => setTeacher(e.target.value)}><option value="" disabled>Pilih guru</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
          <fieldset><legend className="mb-2 text-sm font-medium">Kelas yang diajar</legend>
            {classes.length ? <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">{classes.map((c) => <Checkbox key={c.id} className="rounded-lg border px-3 py-2" label={c.name} checked={picked.includes(c.id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))} />)}</div>
              : <p className="text-sm text-muted-foreground">Belum ada kelas aktif yang cocok pada tahun ajaran ini.</p>}
          </fieldset>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button pending={pending} disabled={!teacher || !picked.length} onClick={() => run(() => assignTeacher({ teacher_id: teacher, subject_id: subject.id, semester_id: semesterId, academic_year_id: yearId, classes: picked }), { success: (n) => `Guru ditugaskan ke ${n} kelas.`, onSuccess: () => setOpen(false) })}>Tugaskan</Button></DialogFooter>
      </Dialog>
    </>
  );
}
