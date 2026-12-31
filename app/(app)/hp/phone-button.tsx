"use client";

import { Smartphone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

declare global { interface Window { /** Disediakan desktop/pramuat.cjs, hanya di jendela aplikasi. */ mteacher?: { nyalakanHp: () => Promise<void> } } }

export function PhoneButton() {
  const [state, setState] = useState<"siap" | "tunggu" | "peramban">("siap");
  if (state === "peramban") return <p className="text-sm font-semibold">Buka halaman ini dari aplikasi MTeacher, bukan dari browser.</p>;
  return (
    <Button pending={state === "tunggu"} onClick={() => {
      if (!window.mteacher) return setState("peramban");
      setState("tunggu");
      void window.mteacher.nyalakanHp().catch(() => setState("siap"));
    }}>{state === "siap" && <Smartphone />} Izinkan akses dari HP</Button>
  );
}
