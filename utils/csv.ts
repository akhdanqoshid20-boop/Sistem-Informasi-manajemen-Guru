export type Cell = string | number | null | undefined;

/** Sel yang diawali = + - @ bisa dijalankan sebagai rumus oleh Excel, jadi dinetralkan. */
export function safeCell(v: Cell): string | number {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return v;
  return /^[=+\-@\t\r]/.test(v) && !/^[+-]?\d[\d\s.,-]*$/.test(v) ? `'${v}` : v;
}

export function toCsv(rows: Cell[][]): string {
  const esc = (v: Cell) => {
    const s = String(safeCell(v));
    return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM supaya Excel membaca huruf dengan benar.
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}
