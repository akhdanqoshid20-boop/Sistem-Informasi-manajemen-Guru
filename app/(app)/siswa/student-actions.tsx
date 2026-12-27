"use client";

import { Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/shared/confirm";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { Tables } from "@/types/database";
import { deleteStudent } from "./actions";
import { StudentForm, type ClassOption } from "./student-form";

type Common = { classes: ClassOption[]; yearName: string };

export const AddStudent = (p: Common) => <StudentForm {...p} trigger={(open) => <Button onClick={open}><Plus /> Tambah siswa</Button>} />;

export function StudentActions({ student, classId, afterDelete, buttons, ...common }: Common & {
  student: Tables<"students">; classId: string | null; afterDelete?: string; buttons?: boolean;
}) {
  const router = useRouter();
  return (
    <StudentForm {...common} student={student} classId={classId} trigger={(edit) => (
      <ConfirmButton
        title={`Hapus ${student.full_name}?`} confirmLabel="Hapus siswa" success="Siswa dihapus."
        description="Data siswa dan kartu QR-nya dihapus permanen. Siswa yang sudah punya absensi atau nilai tidak bisa dihapus."
        onConfirm={() => deleteStudent(student.id)} onDone={() => { if (afterDelete) router.push(afterDelete); }}
        trigger={(remove) => buttons ? (
          <><Button variant="outline" onClick={edit}><Pencil /> Edit</Button><Button variant="dangerGhost" onClick={remove}><Trash2 /> Hapus</Button></>
        ) : (
          <Menu trigger={<Button variant="ghost" size="iconSm" aria-label={`Tindakan untuk ${student.full_name}`}><Ellipsis /></Button>}>
            <MenuItem onSelect={edit}><Pencil /> Edit</MenuItem>
            <MenuItem danger onSelect={remove}><Trash2 /> Hapus</MenuItem>
          </Menu>
        )}
      />
    )} />
  );
}
