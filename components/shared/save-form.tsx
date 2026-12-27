"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/action";

export function SaveForm({ action, children, success = "Tersimpan.", label = "Simpan perubahan" }: {
  action: (v: Record<string, string>) => Promise<ActionResult<unknown>>; children: ReactNode; success?: string; label?: string;
}) {
  const { pending, run } = useAction();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));
      run(() => action(values), { success });
    }}>
      {children}
      <div className="mt-6"><Button type="submit" pending={pending}>{label}</Button></div>
    </form>
  );
}
