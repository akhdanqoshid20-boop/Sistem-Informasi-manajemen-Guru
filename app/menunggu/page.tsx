import { Ban, Hourglass } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { getProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Menunggu persetujuan" };

export default async function WaitingPage() {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.status === "aktif") redirect("/dashboard");
  const blocked = profile.status === "nonaktif";
  const Icon = blocked ? Ban : Hourglass;
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center">
        <LogoMark className="mx-auto size-10" />
        <Icon className={`mx-auto mt-8 size-9 ${blocked ? "text-danger" : "text-sky"}`} aria-hidden />
        <h1 className="mt-4 text-xl font-extrabold">{blocked ? "Akun Anda dinonaktifkan" : "Akun Anda menunggu persetujuan"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {blocked ? "Hubungi administrator sekolah kalau menurut Anda ini keliru." : "Administrator sekolah sudah menerima pemberitahuan. Setelah disetujui, buka kembali halaman ini."}
        </p>
        <p className="mt-5 rounded-lg bg-muted px-4 py-2.5 text-sm font-medium">{profile.email}</p>
        <div className="mt-6 flex justify-center gap-2">
          {/* Tautan biasa supaya status diperiksa ulang dari server. */}
          {!blocked && <Button asChild><a href="/menunggu">Periksa lagi</a></Button>}
          <form action="/auth/keluar" method="post"><Button type="submit" variant="outline">Keluar</Button></form>
        </div>
      </div>
    </main>
  );
}
