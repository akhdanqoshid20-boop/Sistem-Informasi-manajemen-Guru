/** Memakai aplikasi terpasang seperti guru sungguhan, pelan-pelan supaya bisa direkam: node tests/desktop/langsung.mjs <program> <folder hasil> */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, expect } from "@playwright/test";
import ExcelJS from "exceljs";
import QRCode from "qrcode";

const [program, hasil] = process.argv.slice(2).map((x) => path.resolve(x));
mkdirSync(hasil, { recursive: true });
const rumah = mkdtempSync(path.join(tmpdir(), "mteacher-")), excel = path.join(rumah, "Data MTeacher", "Database MTeacher.xlsx"), video = path.join(rumah, "kamera.y4m");
const NAMA = ["Aisyah Putri", "Bagas Prasetyo", "Citra Lestari", "Dimas Aditya", "Eka Wulandari", "Fajar Nugroho"];
const U = "http://127.0.0.1:3210", mulai = Date.now();
const catat = (x) => console.log(`LANGSUNG [${((Date.now() - mulai) / 1000).toFixed(1)}s] ${x}`);
const kesalahan = [];
async function buka(tujuan, args = []) {
  const app = await _electron.launch({ executablePath: program, args: ["--use-fake-device-for-media-stream", ...args, ...(process.platform === "linux" ? ["--no-sandbox"] : [])], env: { ...process.env, MTEACHER_RUMAH: rumah }, timeout: 60_000 });
  const w = await app.firstWindow();
  w.on("pageerror", (e) => kesalahan.push(e.message));
  await app.evaluate(({ session, BrowserWindow, app: a }, folder) => {
    session.defaultSession.on("will-download", (_, item) => item.setSavePath(`${folder}/${item.getFilename()}`));
    a.focus({ steal: true }); BrowserWindow.getAllWindows()[0].center();
  }, hasil);
  await w.waitForURL(tujuan, { timeout: 60_000 });
  return { app, w };
}
const jeda = (w, ms = 1200) => w.waitForTimeout(ms);
const isiBuku = async () => { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(excel); return wb; };
const cari = (wb, pola) => { const h = []; wb.eachSheet((s) => s.eachRow((r) => r.eachCell((c) => { if (pola.test(String(c.value))) h.push(c); }))); return h; };

let { app, w } = await buka(/\/login/);
const foto = async (n) => { await jeda(w, 700); await w.screenshot({ path: `${hasil}/${n}.png` }); };
await foto("01-login");
await w.getByLabel("Nama lengkap").pressSequentially("Bu Contoh", { delay: 60 });
await w.getByLabel("Email").pressSequentially("guru@contoh.test", { delay: 40 });
await w.getByLabel("Kata sandi").pressSequentially("RahasiaUji123", { delay: 40 });
await w.getByRole("button", { name: "Buat akun" }).click();
await w.waitForURL(/\/dashboard/); await jeda(w);
if (process.platform === "darwin") {
  const diDock = execFileSync("lsappinfo", ["list"], { encoding: "utf8" }).split(/^\s*\d+\) /m).filter((x) => x.includes("MTeacher.app") && x.includes('type="Foreground"'));
  assert.equal(diDock.length, 1, `Ikon di Dock harus satu:\n${diDock.join("\n")}`);
}

catat("Akun pertama dibuat, masuk sebagai administrator");

await w.goto(`${U}/pengaturan/sekolah`);
await w.getByLabel("Nama sekolah").fill("SMA Contoh Nusantara");
await w.getByRole("button", { name: "Simpan perubahan" }).click();
await expect(w.getByText("Profil sekolah disimpan.")).toBeVisible(); await jeda(w);
await w.goto(`${U}/pengaturan/tahun-ajaran`);
await w.getByRole("button", { name: "Tahun ajaran" }).click();
await w.getByRole("button", { name: "Simpan" }).click();
await w.getByRole("button", { name: /Aktifkan semester Ganjil/ }).click();
await expect(w.getByText(/Semester Ganjil .* aktif\./)).toBeVisible(); await jeda(w);
await w.goto(`${U}/kelas`);
await w.getByRole("button", { name: "Jenjang" }).click();
await w.getByLabel("Nama jenjang").fill("SMA");
await w.getByRole("button", { name: "Simpan" }).click();
await w.getByRole("button", { name: "Tingkatan", exact: true }).click();
await w.getByLabel("Nama tingkatan").fill("10");
await w.getByRole("button", { name: "Simpan" }).click();
await expect(w.getByRole("heading", { name: "Tingkatan 10" })).toBeVisible();
await w.getByRole("button", { name: "Kelas", exact: true }).first().click();
await w.getByLabel("Nama kelas").fill("X-A, X-B");
await w.getByRole("button", { name: "Tambah kelas" }).click();
await expect(w.getByRole("link", { name: "X-B" })).toBeVisible(); await jeda(w);
await w.goto(`${U}/mata-pelajaran`);
await w.getByRole("button", { name: "Tambah mata pelajaran" }).click();
await w.getByLabel("Kode").fill("mtk");
await w.getByLabel("Nama mata pelajaran").fill("Matematika");
await w.getByRole("button", { name: "Simpan" }).click();
await w.getByRole("button", { name: "Tugaskan guru" }).click();
await w.getByRole("dialog").getByLabel("Guru").selectOption({ label: "Bu Contoh" });
await w.getByLabel("X-A").check(); await jeda(w);
await w.getByRole("button", { name: "Tugaskan", exact: true }).click();
await expect(w.getByText("Guru ditugaskan ke 1 kelas.")).toBeVisible(); await jeda(w);
catat("Sekolah, tahun ajaran, kelas, dan mata pelajaran dibuat");

const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Siswa");
ws.addRow(["NIS", "Nama Lengkap", "Jenis Kelamin", "Tanggal Lahir", "Kelas"]);
NAMA.forEach((n, i) => ws.addRow([24001 + i, n, i % 2 ? "L" : "P", new Date(Date.UTC(2010, i, 10 + i)), "X-A"]));
await wb.xlsx.writeFile(path.join(rumah, "siswa.xlsx"));
await w.goto(`${U}/siswa/impor`);
// Halaman baru menerima file setelah React terpasang.
await w.waitForFunction(() => { const e = document.querySelector("input[type=file]"); return e && Object.keys(e).some((k) => k.startsWith("__reactProps")); });
await w.locator("input[type=file]").setInputFiles(path.join(rumah, "siswa.xlsx"));
await expect(w.getByRole("button", { name: "Simpan 6 siswa" })).toBeVisible(); await jeda(w);
await w.getByRole("button", { name: "Simpan 6 siswa" }).click();
await expect(w.getByText("6 siswa baru, 0 diperbarui, 0 gagal.")).toBeVisible();
await w.goto(`${U}/siswa`); await foto("02-siswa");
catat("6 siswa diimpor dari file Excel");
await w.goto(`${U}/siswa/kartu`);
await w.getByRole("button", { name: "Buat 6 QR" }).click();
await expect(w.getByRole("article")).toHaveCount(6); await foto("03-kartu-qr");
catat("6 kartu QR dibuat");
await app.close();

const token = [...new Set(cari(await isiBuku(), /^[0-9a-f]{40}$/).map((c) => c.value))];
assert.equal(token.length, 6, "Kode QR di file Excel tidak lengkap");
catat("Aplikasi ditutup, data lengkap di file Excel");
const W = 640, H = 480, FPS = 5, chroma = Buffer.alloc((W * H) / 2, 128), bingkai = [Buffer.from(`YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`)];
const dorong = (l, n) => { for (let i = 0; i < n; i++) bingkai.push(Buffer.from("FRAME\n"), l, chroma); };
for (const t of token.slice(0, 4)) {
  const { modules: m } = QRCode.create(`SG1:${t}`, { errorCorrectionLevel: "M" }), l = Buffer.alloc(W * H, 235), p = Math.floor(260 / m.size), x0 = (W - p * m.size) >> 1, y0 = (H - p * m.size) >> 1;
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) for (let y = 0; y < p; y++) l.fill(16, (y0 + r * p + y) * W + x0 + c * p, (y0 + r * p + y) * W + x0 + (c + 1) * p);
  dorong(l, FPS * 2); dorong(Buffer.alloc(W * H, 235), FPS);
}
writeFileSync(video, Buffer.concat(bingkai));

({ app, w } = await buka(/\/dashboard/, ["--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${video}`]));
catat("Dibuka lagi, masih masuk dan datanya masih ada");
await w.goto(`${U}/absensi`); await jeda(w);
await w.getByRole("button", { name: "Mulai absensi" }).click();
await expect(w.getByRole("heading", { name: /Kelas X-A/ })).toBeVisible();
await w.getByRole("button", { name: "Nyalakan kamera" }).click();
await expect(w.getByTestId("hadir")).toHaveText("4 / 6", { timeout: 40_000 }); await foto("04-absensi");
catat("4 kartu QR dipindai lewat kamera, 4 siswa hadir");
await w.getByRole("button", { name: /Matikan/ }).click();
await w.getByRole("button", { name: "Tutup sesi" }).click();
await w.getByRole("dialog").getByRole("button", { name: "Tutup sesi" }).click();
await expect(w.getByTestId("belum")).toHaveText("0"); await jeda(w);
catat("Sesi ditutup, 2 siswa yang tidak hadir menjadi Alpa");

await w.goto(`${U}/nilai`);
await w.getByRole("button", { name: "Komponen dan bobot" }).click(); await jeda(w);
await w.getByRole("button", { name: "Simpan komponen" }).click();
const kolom = (k, n) => w.getByLabel(`${k}, ${n}`);
await expect(kolom("Tugas", NAMA[0])).toBeVisible();
for (const [i, n] of NAMA.entries()) for (const [j, k] of ["Tugas", "Kuis", "Praktik", "UTS", "UAS"].entries()) await kolom(k, n).fill(i === 0 ? ["80", "90", "70", "85", "95"][j] : String(62 + ((i * 7 + j * 5) % 36)));
await expect(w.getByRole("row", { name: new RegExp(NAMA[0]) })).toContainText("84,5");
await w.getByRole("button", { name: "Simpan nilai" }).click();
await expect(w.getByText("30 nilai disimpan.")).toBeVisible(); await foto("05-nilai");
catat("30 nilai diisi, nilai akhir dihitung otomatis");
await w.getByRole("link", { name: "Lihat laporan" }).click();
await expect(w.getByRole("heading", { name: "Rekap nilai Matematika" })).toBeVisible(); await foto("06-laporan");
await w.goto(`${U}/rekap-kehadiran`); await expect(w.getByRole("table")).toBeVisible(); await foto("07-rekap");

// Nama siswa diganti langsung di file Excel selagi aplikasi terbuka.
await jeda(w, 3000);
const buku = await isiBuku(), sel = cari(buku, /^Eka Wulandari$/);
assert(sel.length, "Nama siswa tidak ada di Excel");
sel[0].value = "Eka Wulandari Sari"; await buku.xlsx.writeFile(excel);
await expect(async () => { await w.goto(`${U}/siswa`); await expect(w.getByText("Eka Wulandari Sari").first()).toBeVisible({ timeout: 1500 }); }).toPass({ timeout: 30_000 });
await jeda(w); catat("Perubahan dari file Excel masuk ke aplikasi");
await w.goto(`${U}/dashboard`); await expect(w.getByText("Total siswa")).toBeVisible(); await foto("08-dashboard");
await app.close();
assert.deepEqual(kesalahan, []);
catat("SELESAI tanpa error");
