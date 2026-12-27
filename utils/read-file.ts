import type { Cell } from "@/utils/csv";

/** Membaca .xlsx atau .csv di peramban menjadi tabel mentah. */
export async function readTable(file: File): Promise<Cell[][]> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran file melebihi 5 MB.");
  if (/\.csv$/i.test(file.name)) {
    const { default: Papa } = await import("papaparse");
    return Papa.parse<string[]>((await file.text()).replace(/^\uFEFF/, ""), { skipEmptyLines: false }).data;
  }
  if (!/\.xlsx$/i.test(file.name)) throw new Error("Gunakan file .xlsx atau .csv. File .xls lama perlu disimpan ulang sebagai .xlsx.");
  const { default: ExcelJS } = await import("exceljs/dist/exceljs.min.js");
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await file.arrayBuffer()); }
  catch { throw new Error("File Excel ini rusak atau terkunci kata sandi."); }
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("File Excel ini kosong.");
  const out: Cell[][] = [];
  for (let r = 1; r <= Math.min(ws.rowCount, 10000); r++) {
    const row = ws.getRow(r), cells: Cell[] = [];
    for (let c = 1; c <= Math.min(ws.columnCount, 40); c++) {
      const v = row.getCell(c).value;
      cells.push(v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "number" ? v : row.getCell(c).text);
    }
    out.push(cells);
  }
  return out;
}
