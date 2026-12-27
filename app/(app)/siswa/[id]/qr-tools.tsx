"use client";

import { Download, QrCode, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/shared/confirm";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { slug } from "@/utils/export";
import { generateQr } from "../actions";

export function QrTools({ studentId, name, nis, payload }: { studentId: string; name: string; nis: string; payload: string | null }) {
  const { pending, run } = useAction();
  async function download() {
    try {
      const { toDataURL } = await import("qrcode");
      const href = await toDataURL(payload!, { width: 800, margin: 3, errorCorrectionLevel: "M" });
      Object.assign(document.createElement("a"), { href, download: `qr-${slug(nis)}-${slug(name)}.png` }).click();
    } catch { toast.error("QR gagal diunduh. Coba lagi."); }
  }
  if (!payload) return <Button className="mt-4" pending={pending} onClick={() => run(() => generateQr([studentId]), { success: "QR dibuat." })}>{!pending && <QrCode />} Buat QR</Button>;
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={download}><Download /> Unduh PNG</Button>
      <ConfirmButton
        title="Ganti QR siswa ini?" description="Pakai ini kalau kartunya hilang atau disalahgunakan. QR lama langsung tidak berlaku, dan kartu baru perlu dicetak."
        confirmLabel="Ganti QR" success="QR diganti. Cetak kartu barunya." onConfirm={() => generateQr([studentId], true)}
        trigger={(open) => <Button size="sm" variant="ghost" onClick={open}><RefreshCw /> Ganti QR</Button>}
      />
    </div>
  );
}
