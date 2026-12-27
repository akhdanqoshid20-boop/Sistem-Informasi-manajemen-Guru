"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";

/** Menjalankan Server Action dengan status pending, toast, dan penyegaran data. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = useCallback(<T,>(
    call: () => Promise<ActionResult<T>>,
    opts: { success?: string | ((d: T) => string); onSuccess?: (d: T) => void; refresh?: boolean } = {},
  ) => {
    start(async () => {
      let r: ActionResult<T>;
      try {
        r = await call();
      } catch {
        r = { ok: false, error: "Tidak bisa menghubungi server. Periksa koneksi internet lalu coba lagi." };
      }
      if (!r.ok) { toast.error(r.error); return; }
      if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(r.data) : opts.success);
      opts.onSuccess?.(r.data);
      if (opts.refresh !== false) router.refresh();
    });
  }, [router]);
  return { pending, run };
}
