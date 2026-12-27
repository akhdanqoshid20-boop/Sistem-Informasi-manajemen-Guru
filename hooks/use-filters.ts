"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

/** Filter disimpan di URL: bisa dibagikan, dan tombol Kembali tetap bekerja. */
export function useFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    const next = new URLSearchParams(params.toString());
    if (!("hal" in patch)) next.delete("hal");
    for (const [k, v] of Object.entries(patch)) if (v) next.set(k, v); else next.delete(k);
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }, [params, pathname, router]);
  return { get: (k: string) => params.get(k) ?? "", set, pending };
}
