import { Smartphone } from "lucide-react";
import type { Metadata } from "next";
import { toString } from "qrcode";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Card } from "@/components/ui/card";
import { PhoneButton } from "./phone-button";
import { requireProfile } from "@/lib/auth";
import { supabaseEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Buka di HP" };

const STEPS = [
  ["Sambungkan HP ke Wi-Fi yang sama", "HP dan laptop harus memakai Wi-Fi yang sama. Laptop harus tetap menyala."],
  ["Pindai kode di samping dengan kamera HP", "Bisa juga mengetik alamatnya di Chrome, lengkap dengan https:// di depannya."],
  ["Lewati peringatan \"Koneksi Anda tidak pribadi\"", "Ketuk Lanjutan, lalu Lanjutkan ke alamat itu. Peringatan ini muncul karena sertifikatnya dibuat laptop ini sendiri. Lakukan hanya di Wi-Fi yang Anda percaya."],
  ["Masuk seperti biasa, lalu izinkan kamera", "Pakai email dan kata sandi yang sama dengan di laptop."],
];

export default async function PhonePage() {
  await requireProfile();
  const status = (await (await fetch(`${supabaseEnv().url}/lokal/status`, { cache: "no-store" })).json()) as { hp: string[] | null; mac: boolean; aplikasi_desktop: boolean };
  const [address, ...others] = status.hp ?? [];
  const svg = address && await toString(address, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return (
    <>
      <PageHeader title="Buka di HP" description="Pakai kamera HP untuk absensi. Datanya tetap tersimpan di laptop." />
      <Card className="max-w-4xl p-5 sm:p-6">
        {!address || !svg ? (
          <EmptyState icon={Smartphone} action={!status.hp && status.aplikasi_desktop && <PhoneButton />} title={status.hp ? "Laptop belum tersambung ke Wi-Fi" : "Sambungan HP belum dinyalakan"}>
            {status.hp ? "Sambungkan laptop ke Wi-Fi, lalu muat ulang halaman ini." : status.aplikasi_desktop ? "Nyalakan hanya saat diperlukan, dan di Wi-Fi yang Anda percaya." : `Tutup jendela MTeacher di laptop, lalu klik dua kali "Jalankan MTeacher + HP${status.mac ? ".command" : ".bat"}".`}
          </EmptyState>
        ) : (
          <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
            <ol className="space-y-5">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
                  <div><p className="font-bold">{title}</p><p className="mt-0.5 text-sm text-muted-foreground">{text}</p></div>
                </li>
              ))}
            </ol>
            <div className="text-center">
              <div role="img" aria-label={`Kode QR alamat ${address}`} className="rounded-xl border bg-white p-3 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
              <p className="mt-3 break-all font-bold text-primary" data-testid="alamat">{address}</p>
              {others.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Tidak terbuka? Coba {others.join(" atau ")}</p>}
            </div>
          </div>
        )}
      </Card>
      {address && <p className="mt-4 max-w-4xl text-sm text-muted-foreground">Tetap tidak terbuka? {status.mac ? "Saat macOS bertanya apakah node boleh menerima sambungan masuk, pilih Izinkan." : "Saat Windows bertanya soal firewall, pilih Izinkan untuk jaringan pribadi."} Sebagian Wi-Fi sekolah memblokir sambungan antarperangkat. Kalau begitu, nyalakan hotspot di HP lalu sambungkan laptop ke hotspot itu.</p>}
    </>
  );
}
