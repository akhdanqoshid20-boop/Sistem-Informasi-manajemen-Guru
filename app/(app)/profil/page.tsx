import type { Metadata } from "next";
import { SaveForm } from "@/components/shared/save-form";
import { PageHeader } from "@/components/shared/states";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { requireProfile } from "@/lib/auth";
import { MODE_LOKAL } from "@/lib/env";
import { updateProfile } from "../actions";

export const metadata: Metadata = { title: "Profil saya" };

export default async function ProfilePage() {
  const p = await requireProfile();
  return (
    <>
      <PageHeader title="Profil saya" description={`Peran Anda: ${p.role === "administrator" ? "administrator" : "guru"}. Peran hanya bisa diubah administrator lain.`} />
      <Card className="max-w-xl p-5 sm:p-6">
        <SaveForm action={updateProfile} success="Profil disimpan.">
          <div className="space-y-4">
            <Field label={MODE_LOKAL ? "Email" : "Email Google"} hint={MODE_LOKAL ? "Dipakai untuk masuk" : "Mengikuti akun Google yang dipakai login"}>{(f) => <Input {...f} value={p.email} disabled readOnly />}</Field>
            <Field label="Nama lengkap dan gelar" required>{(f) => <Input {...f} name="full_name" defaultValue={p.full_name} maxLength={150} autoComplete="name" />}</Field>
            <Field label="NIP">{(f) => <Input {...f} name="nip" defaultValue={p.nip ?? ""} maxLength={30} />}</Field>
            <Field label="Nomor telepon">{(f) => <Input {...f} type="tel" name="phone" defaultValue={p.phone ?? ""} maxLength={30} autoComplete="tel" />}</Field>
          </div>
        </SaveForm>
      </Card>
    </>
  );
}
