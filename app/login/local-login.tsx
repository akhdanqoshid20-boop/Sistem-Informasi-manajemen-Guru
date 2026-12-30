"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Kata sandi diperiksa layanan data di komputer ini, tanpa internet. */
export function LocalLogin({ next, firstRun }: { next: string; firstRun: boolean }) {
  const [register, setRegister] = useState(firstRun);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const hint = firstRun
    ? register ? "Belum ada akun di laptop ini. Akun pertama ini menjadi administrator." : "Belum ada akun di laptop ini. Pilih Daftar untuk membuat akun pertama."
    : register ? "Akun yang belum didaftarkan administrator perlu disetujui dulu." : "Pakai email dan kata sandi Anda.";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    const credentials = { email: get("email").trim(), password: get("password") };
    setPending(true);
    setError("");
    const { auth } = createClient();
    const res = register ? await auth.signUp({ ...credentials, options: { data: { full_name: get("full_name") } } }) : await auth.signInWithPassword(credentials);
    if (res.error) {
      setPending(false);
      setError(res.error.status ? res.error.message : "Layanan data tidak menjawab. Pastikan jendela MTeacher masih terbuka.");
      return;
    }
    // Muat penuh supaya server membaca cookie sesi yang baru.
    window.location.assign(next);
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-primary">{register ? "Daftar akun MTeacher" : "Masuk ke MTeacher"}</h1>
      <fieldset className="mt-6 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        <legend className="sr-only">Masuk atau daftar</legend>
        {[false, true].map((value) => (
          <label key={String(value)} className={cn("relative rounded-lg py-2.5 text-center text-sm font-bold has-focus-visible:outline-2 has-focus-visible:outline-ring", register === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            <input type="radio" name="mode" className="absolute inset-0 cursor-pointer opacity-0" checked={register === value} disabled={pending} onChange={() => { setRegister(value); setError(""); }} />
            {value ? "Daftar" : "Masuk"}
          </label>
        ))}
      </fieldset>
      <p className="mt-4 text-sm text-muted-foreground">{hint}</p>
      {error && <p role="alert" className="mt-6 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger-ink">{error}</p>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        {register && <Field label="Nama lengkap" required>{(p) => <Input {...p} name="full_name" autoComplete="name" required maxLength={150} />}</Field>}
        <Field label="Email" required>{(p) => <Input {...p} type="email" name="email" autoComplete="username" required />}</Field>
        <Field label="Kata sandi" required hint={register ? "Minimal 8 karakter" : undefined}>
          {(p) => <Input {...p} type="password" name="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : undefined} />}
        </Field>
        <Button type="submit" size="lg" className="mt-2 w-full" pending={pending}>{register ? "Buat akun" : "Masuk"}</Button>
      </form>
    </>
  );
}
