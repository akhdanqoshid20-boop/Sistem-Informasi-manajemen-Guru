"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/action";

/** Dialog berisi formulir. Nilai diambil dari FormData lalu dikirim ke Server Action. */
export function FormDialog({ trigger, title, description, submitLabel = "Simpan", success = "Tersimpan.", action, children, className }: {
  trigger: (open: () => void) => ReactNode; title: string; description?: ReactNode; submitLabel?: string; success?: string;
  action: (values: Record<string, string>) => Promise<ActionResult<unknown>>; children: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction();
  return (
    <>
      {trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen} title={title} description={description} className={className}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
            run(() => action(values), { success, onSuccess: () => setOpen(false) });
          }}
        >
          <div className="space-y-4">{children}</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button type="submit" pending={pending}>{submitLabel}</Button>
          </DialogFooter>
        </form>
      </Dialog>
    </>
  );
}
