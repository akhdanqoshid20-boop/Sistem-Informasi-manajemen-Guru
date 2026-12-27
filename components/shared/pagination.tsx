"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFilters } from "@/hooks/use-filters";

export function Pagination({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
  const { set, pending } = useFilters();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  return (
    <nav aria-label="Halaman" className="no-print flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
      <span className="tabular">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} dari {total}</span>
      <span className="flex items-center gap-2">
        <Button variant="outline" size="iconSm" aria-label="Halaman sebelumnya" disabled={page <= 1 || pending} onClick={() => set({ hal: String(page - 1) })}><ChevronLeft /></Button>
        <span className="tabular">{page} / {pages}</span>
        <Button variant="outline" size="iconSm" aria-label="Halaman berikutnya" disabled={page >= pages || pending} onClick={() => set({ hal: String(page + 1) })}><ChevronRight /></Button>
      </span>
    </nav>
  );
}
