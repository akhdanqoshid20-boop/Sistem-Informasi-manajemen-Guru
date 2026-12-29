"use client";

import { Ellipsis, ShieldCheck, UserPlus, UserRoundCheck, UserRoundX } from "lucide-react";
import { useState } from "react";
import { ConfirmButton } from "@/components/shared/confirm";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Menu, MenuItem } from "@/components/ui/menu";
import { useAction } from "@/hooks/use-action";
import { MODE_LOKAL } from "@/lib/env";
import type { Enums } from "@/types/database";
import { cancelInvitation, inviteAccount, manageAccount } from "../actions";

type Role = Enums<"app_role">;

export const InviteButton = () => (
  <FormDialog title="Daftarkan guru" description={`Tidak ada email yang dikirim. Beri tahu gurunya untuk ${MODE_LOKAL ? "mendaftar dengan email ini di halaman masuk" : "login dengan akun Google ini"}, dan akunnya langsung aktif.`} submitLabel="Daftarkan" success="Email didaftarkan." action={inviteAccount}
    trigger={(o) => <Button onClick={o}><UserPlus /> Daftarkan guru</Button>}>
    <Field label={MODE_LOKAL ? "Email" : "Email Google"} required>{(p) => <Input {...p} type="email" name="email" autoComplete="off" />}</Field>
    <Field label="Peran" required>{(p) => <Select {...p} name="role" defaultValue="guru"><option value="guru">Guru</option><option value="administrator">Administrator</option></Select>}</Field>
  </FormDialog>
);

export function ApproveButtons({ id, name }: { id: string; name: string }) {
  const { pending, run } = useAction();
  return (
    <div className="flex gap-2">
      <ConfirmButton title={`Tolak ${name}?`} description="Akun ini tidak bisa masuk. Anda masih bisa mengaktifkannya nanti dari daftar akun." confirmLabel="Tolak" success="Akun ditolak." onConfirm={() => manageAccount({ id, role: "guru", status: "nonaktif" })}
        trigger={(o) => <Button size="sm" variant="outline" onClick={o}>Tolak</Button>} />
      <Button size="sm" variant="accent" pending={pending} onClick={() => run(() => manageAccount({ id, role: "guru", status: "aktif" }), { success: `${name} disetujui sebagai guru.` })}>Setujui</Button>
    </div>
  );
}

export function AccountMenu({ id, name, role, active }: { id: string; name: string; role: Role; active: boolean }) {
  const [change, setChange] = useState<"role" | "status">("role");
  const other: Role = role === "guru" ? "administrator" : "guru";
  const isRole = change === "role";
  return (
    <ConfirmButton
      title={isRole ? `Jadikan ${name} ${other}?` : active ? `Nonaktifkan ${name}?` : `Aktifkan ${name}?`} confirmLabel={isRole ? "Ubah peran" : active ? "Nonaktifkan" : "Aktifkan"} tone={!isRole && active ? "danger" : "default"} success="Akun diperbarui."
      description={isRole ? (other === "administrator" ? "Administrator bisa melihat dan mengubah seluruh data sekolah, termasuk akun lain." : "Akun ini hanya akan melihat kelas yang ditugaskan kepadanya.") : active ? "Akun ini langsung kehilangan akses ke semua data." : "Akun ini bisa masuk lagi dengan peran yang sama."}
      onConfirm={() => manageAccount({ id, role: isRole ? other : role, status: isRole ? (active ? "aktif" : "nonaktif") : active ? "nonaktif" : "aktif" })}
      trigger={(open) => (
        <Menu trigger={<Button variant="ghost" size="iconSm" aria-label={`Tindakan untuk ${name}`}><Ellipsis /></Button>}>
          <MenuItem onSelect={() => { setChange("role"); open(); }}><ShieldCheck /> Jadikan {other}</MenuItem>
          <MenuItem danger={active} onSelect={() => { setChange("status"); open(); }}>{active ? <UserRoundX /> : <UserRoundCheck />} {active ? "Nonaktifkan" : "Aktifkan"}</MenuItem>
        </Menu>
      )} />
  );
}
export const CancelInvite = ({ id, email }: { id: string; email: string }) => (
  <ConfirmButton title="Batalkan pendaftaran ini?" description={`${email} tetap bisa login, tapi harus menunggu persetujuan.`} confirmLabel="Batalkan pendaftaran" success="Pendaftaran dibatalkan." onConfirm={() => cancelInvitation(id)} trigger={(o) => <Button size="sm" variant="ghost" onClick={o}>Batalkan</Button>} />
);
