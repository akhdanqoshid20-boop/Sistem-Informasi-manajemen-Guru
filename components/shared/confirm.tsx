"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/action";

/** Tombol yang selalu meminta konfirmasi sebelum menjalankan tindakan. */
export function ConfirmButton({ trigger, title, description, confirmLabel, onConfirm, success, onDone, tone = "danger" }: {
  trigger: (open: () => void) => ReactNode; title: string; description: ReactNode; confirmLabel: string;
  onConfirm: () => Promise<ActionResult<unknown>>; success?: string; onDone?: () => void; tone?: "danger" | "default";
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction();
  return (
    <>
      {trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen} title={title} description={description}>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button variant={tone} pending={pending} onClick={() => run(onConfirm, { success, onSuccess: () => { setOpen(false); onDone?.(); } })}>{confirmLabel}</Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
