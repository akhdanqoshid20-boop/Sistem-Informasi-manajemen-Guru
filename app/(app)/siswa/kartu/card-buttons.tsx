"use client";

import { Printer, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { generateQr } from "../actions";

export const PrintButton = ({ disabled }: { disabled?: boolean }) => <Button variant="outline" disabled={disabled} onClick={() => window.print()}><Printer /> Cetak kartu</Button>;

export function GenerateButton({ ids }: { ids: string[] }) {
  const { pending, run } = useAction();
  return <Button pending={pending} onClick={() => run(() => generateQr(ids), { success: (n) => `${n} QR dibuat.` })}>{!pending && <QrCode />} Buat {ids.length} QR</Button>;
}
