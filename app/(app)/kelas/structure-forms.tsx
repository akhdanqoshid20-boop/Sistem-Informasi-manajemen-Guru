"use client";

import { Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/shared/confirm";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { Tables } from "@/types/database";
import { addClasses, removeStructure, saveGrade, saveLevel, updateClass } from "./actions";

type Level = Pick<Tables<"education_levels">, "id" | "name" | "sort_order">;
type Grade = Pick<Tables<"grades">, "id" | "name" | "sort_order" | "education_level_id">;
type Open = (open: () => void) => ReactNode;

const OrderField = ({ value }: { value?: number }) => (
  <Field label="Urutan" hint="Angka kecil tampil lebih dulu">{(p) => <Input {...p} name="sort_order" type="number" min={0} max={999} defaultValue={value ?? 0} />}</Field>
);

function LevelForm({ level, trigger }: { level?: Level; trigger: Open }) {
  return (
    <FormDialog trigger={trigger} title={level ? "Edit jenjang" : "Tambah jenjang"} action={(v) => saveLevel({ ...v, id: level?.id ?? "" })}>
      <Field label="Nama jenjang" required>{(p) => <Input {...p} name="name" defaultValue={level?.name} placeholder="SMA" maxLength={60} />}</Field>
      <OrderField value={level?.sort_order} />
    </FormDialog>
  );
}
function GradeForm({ grade, levels, trigger }: { grade?: Grade; levels: Level[]; trigger: Open }) {
  return (
    <FormDialog trigger={trigger} title={grade ? "Edit tingkatan" : "Tambah tingkatan"} action={(v) => saveGrade({ ...v, id: grade?.id ?? "" })}>
      <Field label="Jenjang" required>{(p) => <Select {...p} name="education_level_id" defaultValue={grade?.education_level_id ?? levels[0]?.id}>{levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>}</Field>
      <Field label="Nama tingkatan" required>{(p) => <Input {...p} name="name" defaultValue={grade?.name} placeholder="10" maxLength={60} />}</Field>
      <OrderField value={grade?.sort_order} />
    </FormDialog>
  );
}
export const AddLevel = () => <LevelForm trigger={(o) => <Button variant="outline" onClick={o}><Plus /> Jenjang</Button>} />;
export const AddGrade = ({ levels }: { levels: Level[] }) => <GradeForm levels={levels} trigger={(o) => <Button onClick={o} disabled={!levels.length}><Plus /> Tingkatan</Button>} />;

export function AddClasses({ grade, yearId }: { grade: Grade; yearId: string }) {
  return (
    <FormDialog title={`Tambah kelas di tingkatan ${grade.name}`} submitLabel="Tambah kelas" success="Kelas ditambahkan."
      trigger={(o) => <Button size="sm" variant="secondary" onClick={o}><Plus /> Kelas</Button>}
      action={(v) => addClasses({ ...v, grade_id: grade.id, academic_year_id: yearId })}>
      <Field label="Nama kelas" required hint="Beberapa kelas sekaligus? Pisahkan dengan koma.">{(p) => <Input {...p} name="names" placeholder="X-A, X-B, X-C" />}</Field>
    </FormDialog>
  );
}

function RowMenu({ label, edit, remove }: { label: string; edit: () => void; remove: () => void }) {
  return (
    <Menu trigger={<Button variant="ghost" size="iconSm" aria-label={`Tindakan untuk ${label}`}><Ellipsis /></Button>}>
      <MenuItem onSelect={edit}><Pencil /> Edit</MenuItem>
      <MenuItem danger onSelect={remove}><Trash2 /> Hapus</MenuItem>
    </Menu>
  );
}
function withDelete(table: Parameters<typeof removeStructure>[0], id: string, label: string, edit: () => void) {
  return (
    <ConfirmButton title={`Hapus ${label}?`} description="Hanya bisa dihapus kalau belum ada data yang memakainya." confirmLabel="Hapus" success={`${label} dihapus.`}
      onConfirm={() => removeStructure(table, id)} trigger={(remove) => <RowMenu label={label} edit={edit} remove={remove} />} />
  );
}
export const LevelMenu = ({ level }: { level: Level }) => <LevelForm level={level} trigger={(edit) => withDelete("education_levels", level.id, `jenjang ${level.name}`, edit)} />;
export const GradeMenu = ({ grade, levels }: { grade: Grade; levels: Level[] }) => <GradeForm grade={grade} levels={levels} trigger={(edit) => withDelete("grades", grade.id, `tingkatan ${grade.name}`, edit)} />;

export function ClassMenu({ item, teachers, grades }: { item: Tables<"classes">; teachers: { id: string; name: string }[]; grades: { id: string; name: string; level: string }[] }) {
  return (
    <FormDialog title={`Edit kelas ${item.name}`} action={(v) => updateClass({ ...v, id: item.id })} trigger={(edit) => withDelete("classes", item.id, `kelas ${item.name}`, edit)}>
      <Field label="Nama kelas" required>{(p) => <Input {...p} name="name" defaultValue={item.name} maxLength={60} />}</Field>
      <Field label="Tingkatan" required>{(p) => <Select {...p} name="grade_id" defaultValue={item.grade_id}>{grades.map((g) => <option key={g.id} value={g.id}>{g.level}, {g.name}</option>)}</Select>}</Field>
      <Field label="Wali kelas">{(p) => <Select {...p} name="homeroom_teacher_id" defaultValue={item.homeroom_teacher_id ?? ""}><option value="">Belum ditentukan</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>}</Field>
      <Checkbox name="is_active" defaultChecked={item.is_active} label="Kelas aktif" hint="Kelas nonaktif tidak bisa dibuka absensinya, tapi riwayatnya tetap ada." />
    </FormDialog>
  );
}
