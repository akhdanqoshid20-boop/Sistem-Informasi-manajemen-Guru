/** Baca tulis .xlsx yang kecil dan cepat. File .xlsx adalah ZIP berisi XML. */
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export const lolos = (s) => String(s)
  .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, "_x005F_")
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
  .replace(/[&<>"\r]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\r": "&#13;" })[c]);
const buka = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (_, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(Number(d)) : { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n] ?? ""))
  .replace(/_x([0-9A-Fa-f]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

export function huruf(i) { let s = ""; for (let n = i + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; }
const nomor = (h) => [...h].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

// ------------------------------------------------------------------ ZIP
export const padatkan = (nama, isi) => { const b = Buffer.from(isi); return { nama, crc: crc32(b), asli: b.length, data: deflateRawSync(b, { level: 3 }) }; };

export function zip(entri) {
  const bagian = [], pusat = []; let posisi = 0;
  for (const e of entri) {
    const nama = Buffer.from(e.nama), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(e.crc, 14); h.writeUInt32LE(e.data.length, 18); h.writeUInt32LE(e.asli, 22); h.writeUInt16LE(nama.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(posisi, 42);
    bagian.push(h, nama, e.data); pusat.push(c, nama);
    posisi += 30 + nama.length + e.data.length;
  }
  const p = Buffer.concat(pusat), akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0); akhir.writeUInt16LE(entri.length, 8); akhir.writeUInt16LE(entri.length, 10); akhir.writeUInt32LE(p.length, 12); akhir.writeUInt32LE(posisi, 16);
  return Buffer.concat([...bagian, p, akhir]);
}

function unzip(buf) {
  const akhir = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (akhir < 0) throw new Error("File ini bukan Excel .xlsx yang utuh.");
  const isi = new Map(); let p = buf.readUInt32LE(akhir + 16);
  for (let i = buf.readUInt16LE(akhir + 10); i > 0; i--) {
    const metode = buf.readUInt16LE(p + 10), panjang = buf.readUInt32LE(p + 20), n = buf.readUInt16LE(p + 28), lokal = buf.readUInt32LE(p + 42);
    const mulai = lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28), data = buf.subarray(mulai, mulai + panjang);
    isi.set(buf.toString("utf8", p + 46, p + 46 + n), () => (metode ? inflateRawSync(data) : data).toString("utf8"));
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return isi;
}

// ---------------------------------------------------------------- Tulis
/** kolom: { judul, lebar, sembunyi, info, angka, pilihan }. baris: array nilai (teks, angka, atau null). */
export function xmlSheet({ kolom, baris, polos = false }) {
  const sel = (v, k, r, s) => (v === null || v === undefined || v === "" ? "" : typeof v === "number"
    ? `<c r="${huruf(k)}${r}" s="${s}"><v>${v}</v></c>` : `<c r="${huruf(k)}${r}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${lolos(v)}</t></is></c>`);
  const gaya = kolom.map((k) => (polos ? 5 : k.info ? 4 : k.angka ? 0 : 1)), out = [];
  if (!polos) out.push(`<row r="1" ht="22" customHeight="1">${kolom.map((k, i) => sel(k.judul, i, 1, k.info ? 3 : 2)).join("")}</row>`);
  const awal = polos ? 1 : 2;
  baris.forEach((b, i) => out.push(`<row r="${i + awal}">${b.map((v, k) => sel(v, k, i + awal, polos && i === 0 ? 6 : gaya[k])).join("")}</row>`));
  const pilihan = kolom.map((k, i) => (k.pilihan ? `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${huruf(i)}2:${huruf(i)}${baris.length + 1000}"><formula1>"${k.pilihan.join(",")}"</formula1></dataValidation>` : "")).filter(Boolean);
  return `${KEPALA}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"${polos ? ' showGridLines="0"' : ""}>${polos ? "" : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'}</sheetView></sheetViews>`
    + `<cols>${kolom.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${k.lebar ?? 16}" style="${gaya[i]}" customWidth="1"${k.sembunyi ? ' hidden="1"' : ""}/>`).join("")}</cols>`
    + `<sheetData>${out.join("")}</sheetData>${polos ? "" : `<autoFilter ref="A1:${huruf(kolom.length - 1)}${baris.length + 1}"/>`}`
    + `${pilihan.length ? `<dataValidations count="${pilihan.length}">${pilihan.join("")}</dataValidations>` : ""}</worksheet>`;
}

const isian = (w) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${w}"/></patternFill></fill>`;
const GAYA = `${KEPALA}<styleSheet xmlns="${NS}"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF6B7280"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF14305C"/><name val="Calibri"/></font></fonts>`
  + `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${isian("14305C")}${isian("6B7280")}${isian("F3F4F6")}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">`
  + [[0, 0, 0], [49, 0, 0], [49, 1, 2], [49, 1, 3], [49, 2, 4], [49, 0, 0, 1], [49, 3, 0]].map(([n, f, i, bungkus]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${i}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${bungkus ? ' applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' : "/>"}`).join("")
  + `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Bagian tetap di luar isi sheet. */
export function kerangka(namaSheet) {
  const n = namaSheet.map((nama, i) => [nama, i + 1]);
  return [
    ["[Content_Types].xml", `${KEPALA}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${n.map(([, i]) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${KEPALA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${KEPALA}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${n.map(([nama, i]) => `<sheet name="${lolos(nama)}" sheetId="${i}" r:id="rId${i}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${KEPALA}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${n.map(([, i]) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId0" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", GAYA],
  ].map(([nama, isi]) => padatkan(nama, isi));
}

// ----------------------------------------------------------------- Baca
const teksT = (x) => buka([...x.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(""));
const atribut = (s, n) => s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`))?.[1];

/** Mengembalikan Map nama sheet -> [{ no, sel: [nilai] }]. Nilai berupa teks, angka, boolean, atau undefined. */
export function bacaXlsx(buf) {
  const isi = unzip(buf), ambil = (n) => isi.get(n)?.() ?? "";
  const sst = [...ambil("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => teksT(m[1] ?? ""));
  const rel = new Map([...ambil("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s([^>]*)>/g)].map((m) => [atribut(m[1], "Id"), atribut(m[1], "Target")]));
  const hasil = new Map();
  for (const m of ambil("xl/workbook.xml").matchAll(/<sheet\s([^>]*)>/g)) {
    const target = rel.get(atribut(m[1], "r:id")) ?? "", xml = ambil(target.startsWith("/") ? target.slice(1) : `xl/${target}`), baris = [];
    let no = 0;
    for (const r of xml.matchAll(/<row(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      no = Number(atribut(r[1] ?? "", "r") ?? no + 1);
      const sel = []; let k = -1;
      for (const c of (r[2] ?? "").matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const at = c[1] ?? "", alamat = atribut(at, "r"), t = atribut(at, "t"), d = c[2] ?? "", v = d.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];
        k = alamat ? nomor(alamat.replace(/\d+/, "")) : k + 1;
        if (t === "inlineStr") sel[k] = teksT(d);
        else if (v === undefined) continue;
        else if (t === "s") sel[k] = sst[Number(v)];
        else if (t === "b") sel[k] = v === "1";
        else if (t === "str" || t === "e" || t === "d") sel[k] = buka(v);
        else sel[k] = Number(v);
      }
      if (sel.some((v) => v !== undefined && String(v).trim() !== "")) baris.push({ no, sel });
    }
    hasil.set(buka(atribut(m[1], "name")), baris);
  }
  if (!hasil.size) throw new Error("File ini bukan Excel .xlsx yang utuh.");
  return hasil;
}
