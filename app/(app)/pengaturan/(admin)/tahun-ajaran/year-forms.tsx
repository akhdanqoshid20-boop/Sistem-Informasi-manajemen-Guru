"use client";

import { Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/shared/confirm";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Menu, MenuItem } from "@/components/ui/menu";
import { useAction } from "@/hooks/use-action";
import { activateSemester, deleteYear, saveYear } from "../actions";

type Year = { id: string; name: string; start: string; second: string; end: string };

function YearForm({ year, today, trigger }: { year?: Year; today: string; trigger: (open: () => void) => ReactNode }) {
  const first = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) >= 7 ? 0 : 1);
  const d = year ?? { id: "", name: `${first}/${first + 1}`, start: `${first}-07-01`, second: `${first + 1}-01-01`, end: `${first + 1}-06-30` };
  return (
    <FormDialog trigger={trigger} title={year ? "Edit tahun ajaran" : "Tambah tahun ajaran"} description="Sesuaikan tanggalnya dengan kalender akademik sekolah." success="Tahun ajaran disimpan." action={(v) => saveYear({ ...v, id: d.id })}>
      <Field label="Tahun ajaran" required>{(p) => <Input {...p} name="name" defaultValue={d.name} placeholder="2026/2027" pattern="\d{4}/\d{4}" title="Contoh: 2026/2027" />}</Field>
      <Field label="Mulai semester ganjil" required>{(p) => <Input {...p} type="date" name="start" defaultValue={d.start} />}</Field>
      <Field label="Mulai semester genap" required>{(p) => <Input {...p} type="date" name="second" defaultValue={d.second} />}</Field>
      <Field label="Akhir tahun ajaran" required>{(p) => <Input {...p} type="date" name="end" defaultValue={d.end} />}</Field>
    </FormDialog>
  );
}
export const YearButton = ({ today }: { today: string }) => <YearForm today={today} trigger={(o) => <Button onClick={o}><Plus /> Tahun ajaran</Button>} />;
export const YearMenu = ({ year, today }: { year: Year; today: string }) => (
  <YearForm year={year} today={today} trigger={(edit) => (
    <ConfirmButton title={`Hapus tahun ajaran ${year.name}?`} description="Hanya bisa dihapus kalau belum punya kelas dan tidak sedang aktif." confirmLabel="Hapus" success="Tahun ajaran dihapus." onConfirm={() => deleteYear(year.id)}
      trigger={(remove) => <Menu trigger={<Button variant="ghost" size="iconSm" aria-label={`Tindakan untuk ${year.name}`}><Ellipsis /></Button>}><MenuItem onSelect={edit}><Pencil /> Edit</MenuItem><MenuItem danger onSelect={remove}><Trash2 /> Hapus</MenuItem></Menu>} />
  )} />
);
export function ActivateButton({ id, label }: { id: string; label: string }) {
  const { pending, run } = useAction();
  return <Button size="sm" variant="outline" pending={pending} aria-label={`Aktifkan semester ${label}`} onClick={() => run(() => activateSemester(id), { success: `Semester ${label} aktif.` })}>Aktifkan</Button>;
}
