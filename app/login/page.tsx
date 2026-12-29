import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/layout/logo";
import { getProfile } from "@/lib/auth";
import { MODE_LOKAL, supabaseEnv } from "@/lib/env";
import { safeNext } from "@/lib/utils";
import { GoogleButton } from "./google-button";
import { LocalLogin } from "./local-login";

export const metadata: Metadata = { title: "Masuk" };

const ERRORS: Record<string, string> = {
  dibatalkan: "Login dibatalkan. Pilih akun Google Anda untuk melanjutkan.",
  gagal: "Login belum berhasil. Coba lagi, dan pastikan akun Google Anda sudah terverifikasi.",
};

// Pola kursi kelas: 0 kosong, 1 hadir, 2 terlambat.
const SEATS = "111101111111012111101111111110111121";

/** Versi komputer: pendaftar pertama menjadi administrator. */
async function isFirstRun() {
  const res = await fetch(`${supabaseEnv().url}/lokal/status`, { cache: "no-store" });
  return ((await res.json()) as { perlu_admin: boolean }).perlu_admin;
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null);
  if (await getProfile()) redirect(target);
  const message = typeof error === "string" ? ERRORS[error] : undefined;

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-navy-deep p-12 text-white lg:flex">
        <div className="flex items-center gap-3 text-lg font-extrabold"><LogoMark light /> SIM GURU</div>
        <div>
          <div aria-hidden className="mb-10 grid w-full max-w-md grid-cols-9 gap-2">
            {[...SEATS].map((s, i) => (
              <span key={i} className="aspect-square rounded-md" style={{ background: s === "1" ? "#059669" : s === "2" ? "#F59E0B" : "#24406f" }} />
            ))}
          </div>
          <p className="max-w-md text-3xl font-extrabold leading-tight tracking-tight">Absen satu kelas selesai sebelum pelajaran dimulai.</p>
          <p className="mt-4 max-w-md text-navy-soft">Pindai kartu siswa, isi nilai, dan rekapnya langsung jadi.</p>
        </div>
        <p className="text-sm text-navy-soft">Sistem Informasi Manajemen Guru</p>
      </section>

      <section className="flex flex-col justify-center px-6 py-12 sm:px-16">
        <div className="mx-auto w-full max-w-sm">
          <LogoMark className="mb-6 size-12 lg:hidden" />
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">Masuk ke SIM GURU</h1>
          {MODE_LOKAL ? <LocalLogin next={target} firstRun={await isFirstRun()} /> : (
            <>
              <p className="mt-2 text-muted-foreground">Pakai akun Google sekolah atau pribadi Anda.</p>
              {message && <p role="alert" className="mt-6 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger-ink">{message}</p>}
              <GoogleButton next={target} />
              <p className="mt-6 text-sm text-muted-foreground">
                Baru pertama kali? Akun Anda dibuat otomatis, lalu menunggu persetujuan administrator sekolah.
              </p>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
