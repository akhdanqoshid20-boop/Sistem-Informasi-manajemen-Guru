"use client";

import { Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { ExportData } from "@/utils/export";

/** Mengekspor semua siswa sesuai filter, bukan hanya halaman yang terlihat. */
export function ExportStudents({ disabled }: { disabled: boolean }) {
  const params = useSearchParams();
  const [pending, setPending] = useState(false);
  async function run(kind: "xlsx" | "csv") {
    setPending(true);
    try {
      const res = await fetch(`/siswa/ekspor?${params}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as ExportData;
      const { exportCsv, exportExcel } = await import("@/utils/export");
      if (kind === "csv") exportCsv(data); else await exportExcel(data, true);
      toast.success(`${data.rows.length} siswa diunduh.`);
    } catch {
      toast.error("Data siswa gagal diunduh. Coba lagi.");
    } finally { setPending(false); }
  }
  return (
    <Menu trigger={<Button variant="outline" pending={pending} disabled={disabled}>{!pending && <Download />} Unduh</Button>}>
      <MenuItem onSelect={() => run("xlsx")}>Excel (.xlsx)</MenuItem>
      <MenuItem onSelect={() => run("csv")}>CSV</MenuItem>
    </Menu>
  );
}
