import { spawn } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mulaiLayanan } from "../../lokal/layanan.mjs";
import { pakaiFolderLama, sedangDibuka } from "../../lokal/spreadsheet.mjs";
import { bacaXlsx, padatkan, xmlSheet } from "../../lokal/xlsx.mjs";

const folderData = mkdtempSync(path.join(tmpdir(), "mteacher-uji-"));
const FILE = path.join(folderData, "Database MTeacher.xlsx"), SEMENTARA = path.join(folderData, "Database MTeacher (menunggu Excel ditutup).xlsx");
const catatan: string[] = [];
let l: Awaited<ReturnType<typeof mulaiLayanan>>;
const buka = async () => { l = await mulaiLayanan({ folderData, folderMigrasi: "lokal/database", port: 3221, portAplikasi: 3220, log: (s: string) => catatan.push(s), jeda: 50 }); };
const sql = async (q: string) => (await l.db.query(q, [], { rowMode: "array" })).rows.map((r) => (r as unknown[]).join("|")).join("\n");
const tunggu = async (syarat: () => Promise<boolean> | boolean, ms = 9000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await syarat()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error(`Tidak terjadi dalam ${ms} ms. Catatan: ${catatan.join(" / ")}`); };

/** ExcelJS menulis ulang file dengan caranya sendiri (shared strings, tanggal), seperti program spreadsheet sungguhan. */
async function sunting(ubah: (wb: ExcelJS.Workbook) => void) {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(FILE); ubah(wb); await wb.xlsx.writeFile(FILE);
}
const kolom = (ws: ExcelJS.Worksheet, judul: string) => (ws.getRow(1).values as string[]).indexOf(judul);
const baris = (ws: ExcelJS.Worksheet, isi: Record<string, ExcelJS.CellValue>) => { const r = ws.getRow(ws.actualRowCount + 1); for (const [k, v] of Object.entries(isi)) { if (kolom(ws, k) < 1) throw new Error(k); r.getCell(kolom(ws, k)).value = v; } r.commit(); };
const isiFile = async (sheet: string) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(FILE); return JSON.stringify(wb.getWorksheet(sheet)!.getSheetValues()); };

beforeAll(async () => {
  await buka();
  await l.db.exec(`
    select private.jadikan_admin('admin@uji.test');
    insert into auth.users (email, encrypted_password, raw_user_meta_data) values ('admin@uji.test', 's1:x', '{"full_name":"Bu Ratna"}'), ('guru@uji.test', 's1:x', '{"full_name":"Pak Budi"}');
    insert into academic_years (name, start_date, end_date, is_active) values ('2026/2027', '2026-07-01', '2027-06-30', true);
    insert into semesters (academic_year_id, term, start_date, end_date, is_active) select id, 1, '2026-07-01', '2026-12-31', true from academic_years;
    insert into education_levels (name) values ('SMA');
    insert into grades (education_level_id, name) select id, '10' from education_levels;
    insert into classes (grade_id, academic_year_id, name) select g.id, y.id, 'X-A' from grades g, academic_years y;
    insert into students (nis, full_name, gender, birth_date, address) values ('00123', 'Aisyah "Ais" <Putri> & Co', 'P', '2010-01-31', E'Jl. Melati 5\\nRT 02 _x0041_ =1+1');`);
  await tunggu(async () => (await isiFile("Siswa")).includes("00123"));
});
afterAll(() => l.tutup());

describe("file Excel sebagai database", () => {
  it("memuat ulang isi yang sama persis setelah aplikasi ditutup", async () => {
    const tabel = "select 'x' || (select json_agg(s order by id)::text from students s) || (select json_agg(s order by id)::text from auth.users s) || (select json_agg(s order by id)::text from audit_logs s) || (select json_agg(s order by id)::text from profiles s)";
    const awal = await sql(tabel);
    await l.tutup(); await buka();
    expect(await sql(tabel)).toBe(awal);
    expect(await sql("select nis from students")).toBe("00123");
    // Trigger tetap hidup setelah memuat.
    await l.db.exec("update students set phone = '0811' where nis = '00123'");
    expect(await sql("select count(*) from audit_logs where entity = 'students' and action = 'ubah'")).toBe("1");
    await tunggu(async () => (await isiFile("Siswa")).includes("0811"));
  });

  it("siswa baru yang diketik di Excel masuk ke aplikasi, lengkap dengan kelasnya", async () => {
    await sunting((wb) => {
      baris(wb.getWorksheet("Siswa")!, { NIS: 24002, "Nama Lengkap": "Bagas Prasetyo", "Jenis Kelamin": "l", "Tanggal Lahir": new Date(Date.UTC(2010, 1, 11)) });
      baris(wb.getWorksheet("Siswa")!, { NIS: "24003", "Nama Lengkap": "Citra", "Jenis Kelamin": "P", "Tanggal Lahir": "5/3/2010", Status: "aktif" });
      baris(wb.getWorksheet("Penempatan Kelas")!, { Siswa: "24002 - Bagas Prasetyo", Kelas: "X-A (2026/2027)" });
    });
    await tunggu(async () => (await sql("select count(*) from students")) === "3");
    expect(await sql("select nis, gender, birth_date::text, status from students where nis like '24%' order by nis")).toBe("24002|L|2010-02-11|aktif\n24003|P|2010-03-05|aktif");
    expect(await sql("select s.nis, c.name from class_enrollments e join students s on s.id = e.student_id join classes c on c.id = e.class_id")).toBe("24002|X-A");
    // ID yang dibuat otomatis ditulis balik ke Excel.
    const id = await sql("select id from students where nis = '24002'");
    await tunggu(async () => (await isiFile("Siswa")).includes(id));
  });

  it("isian tidak sah ditolak utuh, admin diberi tahu, dan salinannya disimpan", async () => {
    await sunting((wb) => baris(wb.getWorksheet("Siswa")!, { NIS: "24002", "Nama Lengkap": "NIS Kembar", "Jenis Kelamin": "P" }));
    await tunggu(async () => (await sql("select body from notifications where title like 'Perubahan di Excel%'")).includes('Sheet "Siswa" baris 5'));
    expect(await sql("select count(*) from students")).toBe("3");
    expect(readdirSync(path.join(folderData, "cadangan")).filter((f) => f.startsWith("tidak terpakai"))).toHaveLength(1);
    await tunggu(async () => !(await isiFile("Siswa")).includes("NIS Kembar"));
  });

  it("saat Excel terbuka data tetap aman, lalu digabung setelah ditutup", async () => {
    const asli = l.excel.gantiNama;
    l.excel.gantiNama = () => { throw Object.assign(new Error("terkunci"), { code: "EBUSY" }); };
    await l.db.exec("insert into subjects (code, name) values ('MTK', 'Matematika')");
    await tunggu(() => existsSync(SEMENTARA));
    // Pengguna menyimpan sheet lain dari Excel yang masih terbuka.
    await sunting((wb) => { const ws = wb.getWorksheet("Siswa")!; ws.eachRow((r) => { if (r.getCell(kolom(ws, "NIS")).value === "24003") r.getCell(kolom(ws, "Nama Lengkap")).value = "Citra Lestari"; }); });
    await tunggu(async () => (await sql("select full_name from students where nis = '24003'")) === "Citra Lestari");
    expect(await sql("select name from subjects")).toBe("Matematika");
    l.excel.gantiNama = asli;
    await tunggu(async () => !existsSync(SEMENTARA) && (await isiFile("Mata Pelajaran")).includes("Matematika"));
    expect(await isiFile("Siswa")).toContain("Citra Lestari");
  });

  // macOS dan Linux tidak mengunci file, jadi aplikasi harus tahu sendiri bahwa filenya sedang dibuka.
  it.skipIf(process.platform === "win32")("file yang sedang dibuka LibreOffice tidak ditimpa", async () => {
    const kunci = path.join(folderData, ".~lock.Database MTeacher.xlsx#"), sebelum = readFileSync(FILE);
    writeFileSync(kunci, "");
    await l.db.exec("insert into subjects (code, name) values ('BIN', 'Bahasa Indonesia')");
    await tunggu(() => existsSync(SEMENTARA));
    expect(readFileSync(FILE).equals(sebelum)).toBe(true);
    rmSync(kunci);
    await tunggu(async () => !existsSync(SEMENTARA) && (await isiFile("Mata Pelajaran")).includes("Bahasa Indonesia"));
  });

  it.runIf(process.platform === "darwin")("Excel yang berjalan di Mac dikenali", async () => {
    const tiruan = path.join(mkdtempSync(path.join(tmpdir(), "excel-")), "Microsoft Excel");
    copyFileSync(process.execPath, tiruan); chmodSync(tiruan, 0o755);
    expect(await sedangDibuka(FILE)).toBe(false);
    const p = spawn(tiruan, ["-e", "setTimeout(() => {}, 20000)"]);
    try { for (let i = 0; i < 50 && !(await sedangDibuka(FILE)); i++) await new Promise((r) => setTimeout(r, 100)); expect(await sedangDibuka(FILE)).toBe(true); } finally { p.kill(); }
  });

  it("sheet yang sama berubah di dua tempat: data aplikasi dipakai, versi Excel disalin", async () => {
    const asli = l.excel.gantiNama;
    l.excel.gantiNama = () => { throw Object.assign(new Error("terkunci"), { code: "EPERM" }); };
    await l.db.exec("update students set phone = '0822' where nis = '24003'");
    await tunggu(() => existsSync(SEMENTARA));
    await sunting((wb) => { const ws = wb.getWorksheet("Siswa")!; ws.getRow(2).getCell(kolom(ws, "Telepon")).value = "0999"; });
    await tunggu(async () => (await sql("select body from notifications")).includes("juga berubah di aplikasi"));
    expect(await sql("select count(*) from students where phone = '0999'")).toBe("0");
    l.excel.gantiNama = asli;
    await tunggu(async () => !existsSync(SEMENTARA) && (await isiFile("Siswa")).includes("0822"));
  });

  it("listrik mati saat Excel terbuka: salinan sementara dipakai saat dibuka lagi", async () => {
    copyFileSync(FILE, path.join(folderData, "lama.xlsx"));
    await l.db.exec("insert into subjects (code, name) values ('IPA', 'Ilmu Alam')");
    await tunggu(async () => (await isiFile("Mata Pelajaran")).includes("Ilmu Alam"));
    await l.tutup();
    copyFileSync(FILE, SEMENTARA); copyFileSync(path.join(folderData, "lama.xlsx"), FILE);
    await buka();
    expect(await sql("select count(*) from subjects where code = 'IPA'")).toBe("1");
    expect(existsSync(SEMENTARA)).toBe(false);
  });

  it("data dari versi yang bernama SIM GURU ikut terbaca", async () => {
    await l.tutup();
    const lama = path.join(folderData, "Database SIM GURU.xlsx");
    renameSync(FILE, lama);
    await buka();
    expect(await sql("select count(*) from students")).toBe("3");
    expect([existsSync(FILE), existsSync(lama)]).toEqual([true, false]);
  });

  it("folder SIM GURU menggantikan folder baru yang kosong, tetapi tidak yang sudah berisi akun", async () => {
    const induk = mkdtempSync(path.join(tmpdir(), "mteacher-pindah-")), lama = path.join(induk, "Data SIM GURU"), baru = path.join(induk, "Data MTeacher");
    const kosong = await mulaiLayanan({ folderData: baru, folderMigrasi: "lokal/database", port: 3231, portAplikasi: 3230, log: () => {}, jeda: 50 });
    await kosong.tutup();
    mkdirSync(lama); writeFileSync(path.join(lama, "tanda.txt"), "lama");
    pakaiFolderLama(lama, baru, () => {});
    expect([existsSync(path.join(baru, "tanda.txt")), existsSync(lama), readdirSync(induk).length]).toEqual([true, false, 2]);

    cpSync(FILE, path.join(baru, "Database MTeacher.xlsx"));
    mkdirSync(lama);
    pakaiFolderLama(lama, baru, () => {});
    expect([existsSync(path.join(baru, "tanda.txt")), existsSync(lama)]).toEqual([true, true]);
  });

  it("file rusak menghentikan aplikasi tanpa menyentuh filenya", async () => {
    await l.tutup();
    const baik = readFileSync(FILE);
    writeFileSync(FILE, baik.subarray(0, 5000));
    await expect(buka()).rejects.toThrow(/Excel/);
    expect(readFileSync(FILE)).toHaveLength(5000);
    writeFileSync(FILE, baik);
    await buka();
    expect(await sql("select count(*) from students")).toBe("3");
  });
});

it("situs lain dan alamat lain ditolak", async () => {
  const minta = (headers: Record<string, string>) => fetch("http://127.0.0.1:3221/lokal/status", { headers }).then((r) => r.status);
  expect(await minta({})).toBe(200);
  expect(await minta({ origin: "http://127.0.0.1:3220" })).toBe(200);
  expect(await minta({ origin: "https://jahat.test" })).toBe(403);
});

it("sel khusus tetap utuh", () => {
  const s = xmlSheet({ kolom: [{ judul: "A" }], baris: [["_x0041_ <&> \"x\" \u0007é😀"]] });
  expect(padatkan("a", s).asli).toBeGreaterThan(0);
  expect(s).toContain("_x005F_x0041_ &lt;&amp;&gt; &quot;x&quot; é😀");
  expect(() => bacaXlsx(Buffer.from("bukan excel"))).toThrow(/bukan Excel/);
});
