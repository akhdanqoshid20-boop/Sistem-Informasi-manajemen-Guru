import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";

export default async function SettingsPage() {
  const profile = await requireProfile();
  redirect(profile.role === "administrator" ? "/pengaturan/sekolah" : "/profil");
}
