import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/layout/logo";
import { getProfile } from "@/lib/auth";
import { supabaseEnv } from "@/lib/env";
import { safeNext } from "@/lib/utils";
import { LocalLogin } from "./local-login";

export const metadata: Metadata = { title: "Masuk" };

// Pola kursi kelas: 0 kosong, 1 hadir, 2 terlambat.
const SEATS = "111101111111012111101111111110111121";

/** Pendaftar pertama menjadi administrator. */
async function isFirstRun() {
  const res = await fetch(`${supabaseEnv().url}/lokal/status`, { cache: "no-store" });
  return ((await res.json()) as { perlu_admin: boolean }).perlu_admin;
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const target = safeNext(typeof next === "string" ? next : null);
  if (await getProfile()) redirect(target);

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
          <LocalLogin next={target} firstRun={await isFirstRun()} />
        </div>
      </section>
    </main>
  );
}
