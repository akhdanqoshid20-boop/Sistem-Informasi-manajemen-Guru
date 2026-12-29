"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";

/** Login versi komputer. Kata sandi diperiksa layanan data di komputer ini, tanpa internet. */
export function LocalLogin({ next, firstRun }: { next: string; firstRun: boolean }) {
  const [register, setRegister] = useState(firstRun);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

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
      setError(res.error.status ? res.error.message : "Layanan data tidak menjawab. Pastikan jendela SIM GURU masih terbuka.");
      return;
    }
    // Muat penuh supaya server membaca cookie sesi yang baru.
    window.location.assign(next);
  }

  return (
    <>
      <p className="mt-2 text-muted-foreground">
        {firstRun ? "Buat akun pertama. Akun ini menjadi administrator." : register ? "Buat akun guru baru di komputer ini." : "Pakai email dan kata sandi Anda."}
      </p>
      {error && <p role="alert" className="mt-6 rounded-lg bg-danger-soft px-4 py-3 text-sm text-danger-ink">{error}</p>}
      <form onSubmit={submit} className="mt-6 grid gap-4">
        {register && <Field label="Nama lengkap" required>{(p) => <Input {...p} name="full_name" autoComplete="name" required maxLength={150} />}</Field>}
        <Field label="Email" required>{(p) => <Input {...p} type="email" name="email" autoComplete="username" required />}</Field>
        <Field label="Kata sandi" required hint={register ? "Minimal 8 karakter" : undefined}>
          {(p) => <Input {...p} type="password" name="password" autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 8 : undefined} />}
        </Field>
        <Button type="submit" size="lg" className="mt-2 w-full" pending={pending}>{register ? "Buat akun" : "Masuk"}</Button>
      </form>
      {!firstRun && (
        <p className="mt-6 text-sm text-muted-foreground">
          {register ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <button type="button" className="font-semibold text-primary underline" onClick={() => { setRegister(!register); setError(""); }}>{register ? "Masuk" : "Daftar"}</button>
          {register && ". Akun yang belum didaftarkan administrator perlu disetujui dulu."}
        </p>
      )}
    </>
  );
}
