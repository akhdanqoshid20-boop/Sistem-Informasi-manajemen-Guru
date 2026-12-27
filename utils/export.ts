import { safeCell, toCsv, type Cell } from "@/utils/csv";

export type ExportData = {
  filename: string; title: string; meta?: [string, string][]; columns: string[]; rows: Cell[][];
  school: { name: string; address?: string | null; principal_name?: string | null; principal_nip?: string | null };
  landscape?: boolean;
};

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function exportCsv(d: ExportData) {
  download(new Blob([toCsv([d.columns, ...d.rows])], { type: "text/csv;charset=utf-8" }), `${d.filename}.csv`);
}

// Pustaka besar baru dimuat saat tombolnya ditekan.
export async function exportExcel(d: ExportData, plain = false) {
  const { default: ExcelJS } = await import("exceljs/dist/exceljs.min.js");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Data");
  if (!plain) {
    ws.addRow([d.school.name]).font = { bold: true, size: 13 };
    ws.addRow([d.title]).font = { bold: true };
    d.meta?.forEach(([k, v]) => ws.addRow([`${k}: ${v}`]));
    ws.addRow([]);
  }
  const head = ws.addRow(d.columns);
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14305C" } };
  });
  d.rows.forEach((r) => ws.addRow(r.map((c) => (typeof c === "string" ? c : c ?? "")).map((c) => safeCell(c))));
  d.columns.forEach((c, i) => {
    ws.getColumn(i + 1).width = Math.min(42, Math.max(c.length, ...d.rows.slice(0, 200).map((r) => String(r[i] ?? "").length)) + 3);
  });
  ws.views = [{ state: "frozen", ySplit: head.number }];
  download(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${d.filename}.xlsx`);
}

export async function exportPdf(d: ExportData) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: d.landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight(), m = 14;
  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(20, 48, 92).text(d.school.name, m, 17);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(86, 101, 127);
  if (d.school.address) doc.text(doc.splitTextToSize(d.school.address, w - 2 * m)[0], m, 22);
  doc.setDrawColor(20, 48, 92).setLineWidth(0.5).line(m, 25, w - m, 25);
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(20, 35, 63).text(d.title, m, 33);
  let y = 39;
  doc.setFont("helvetica", "normal").setFontSize(9);
  d.meta?.forEach(([k, v]) => { doc.text(`${k}: ${v}`, m, y); y += 4.6; });
  autoTable(doc, {
    startY: y + 1, margin: { left: m, right: m, bottom: 16 }, head: [d.columns], body: d.rows.map((r) => r.map((c) => String(c ?? ""))),
    styles: { fontSize: 8.5, cellPadding: 1.8, textColor: [20, 35, 63], lineColor: [221, 228, 238], lineWidth: 0.1 },
    headStyles: { fillColor: [20, 48, 92], textColor: 255 }, alternateRowStyles: { fillColor: [247, 249, 252] },
  });
  let end = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  if (d.school.principal_name) {
    if (end + 34 > h - 14) { doc.addPage(); end = 24; }
    const x = w - m - 62;
    doc.text("Mengetahui,", x, end).text("Kepala Sekolah", x, end + 5);
    doc.setFont("helvetica", "bold").text(d.school.principal_name, x, end + 26);
    doc.setFont("helvetica", "normal");
    if (d.school.principal_nip) doc.text(`NIP ${d.school.principal_nip}`, x, end + 31);
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) doc.setPage(i).setFontSize(8).setTextColor(86, 101, 127).text(`Halaman ${i} dari ${pages}`, w - m, h - 8, { align: "right" });
  doc.save(`${d.filename}.pdf`);
}
