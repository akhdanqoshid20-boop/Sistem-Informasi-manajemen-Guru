"use client";

import { Download, FileSpreadsheet, FileText, Printer, Table2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import { exportCsv, exportExcel, exportPdf, type ExportData } from "@/utils/export";

export function ExportMenu({ data, print }: { data: ExportData; print?: boolean }) {
  const [pending, setPending] = useState(false);
  const run = async (fn: () => void | Promise<void>) => {
    setPending(true);
    try { await fn(); toast.success("File diunduh."); }
    catch (e) { console.error(e); toast.error("File gagal dibuat. Coba lagi."); }
    finally { setPending(false); }
  };
  return (
    <Menu trigger={<Button variant="outline" pending={pending} disabled={!data.rows.length}>{!pending && <Download />} Unduh</Button>}>
      <MenuItem onSelect={() => run(() => exportExcel(data))}><FileSpreadsheet /> Excel (.xlsx)</MenuItem>
      <MenuItem onSelect={() => run(() => exportCsv(data))}><Table2 /> CSV</MenuItem>
      <MenuItem onSelect={() => run(() => exportPdf(data))}><FileText /> PDF</MenuItem>
      {print && <MenuItem onSelect={() => setTimeout(() => window.print(), 50)}><Printer /> Cetak halaman</MenuItem>}
    </Menu>
  );
}
