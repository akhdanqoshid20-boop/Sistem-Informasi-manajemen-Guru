import { mkdirSync, readFileSync } from "node:fs";
import { chromium, expect, test, type BrowserContext, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { createUser, sql } from "../integration/helpers";
import { BASE, loginAs, qrVideo } from "./support";

// Seluruh alur lewat antarmuka, dari database kosong: jalankan `supabase db reset` dulu.
test.describe.configure({ mode: "serial" });
const TMP = "tests/e2e/.tmp", SHOT = process.env.SHOTS;
let admin: Page, guru: Page, adminCtx: BrowserContext, guruCtx: BrowserContext;
const problems: string[] = [];
const watch = (p: Page) => {
  p.on("pageerror", (e) => problems.push(`${p.url()}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(`${p.url()}: ${m.text()}`); });
};
const shot = async (p: Page, name: string) => { if (SHOT) await p.screenshot({ path: `${SHOT}/${name}.png`, fullPage: true }); };
const NAMES = ["Aisyah Putri Ramadhani", "Bagas Prasetyo", "Citra Lestari", "Dimas Aditya", "Eka Wulandari", "Farhan Maulana", "Gita Permata", "Hendra Saputra"];

test.beforeAll(async ({ browser }) => {
  mkdirSync(TMP, { recursive: true });
  if (sql("select count(*) from academic_years") !== "0") throw new Error("Database tidak kosong. Jalankan: npx supabase db reset");
  sql("select private.jadikan_admin('kepala@e2e.test')");
  await createUser("kepala@e2e.test", "Ibu Ratna Dewi");
  await createUser("guru@e2e.test", "Pak Budi Santoso");
  adminCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  guruCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  await loginAs(adminCtx, "kepala@e2e.test");
  await loginAs(guruCtx, "guru@e2e.test");
  admin = await adminCtx.newPage(); guru = await guruCtx.newPage();
  watch(admin); watch(guru);
});

test("pengunjung dialihkan ke login dan tombol Google mengarah ke Supabase Auth", async ({ page }) => {
  test.skip(process.env.UJI_LOKAL === "1", "Versi komputer memakai kata sandi: tests/lokal/masuk.spec.ts");
  await page.goto("/siswa?hal=2");
  await expect(page).toHaveURL(/\/login\?next=%2Fsiswa%3Fhal%3D2/);
  await shot(page, "01-login");
  const req = page.waitForRequest(/auth\/v1\/authorize/);
  await page.getByRole("button", { name: "Lanjutkan dengan Google" }).click();
  const u = new URL((await req).url());
  expect(u.searchParams.get("provider")).toBe("google");
  expect(u.searchParams.get("redirect_to")).toContain("/auth/callback?next=%2Fsiswa%3Fhal%3D2");
  await page.goto("/auth/callback?code=palsu");
  await expect(page.getByRole("alert").first()).toContainText("Login belum berhasil");
});

test("guru baru menunggu, admin menyetujui", async () => {
  await guru.goto("/dashboard");
  await expect(guru).toHaveURL(/\/menunggu/);
  await admin.goto("/pengaturan/akun");
  await admin.getByRole("button", { name: "Setujui" }).click();
  await expect(admin.getByText("Pak Budi Santoso disetujui")).toBeVisible();
  await guru.getByRole("link", { name: "Periksa lagi" }).click();
  await expect(guru).toHaveURL(/\/dashboard/);
  await guru.goto("/pengaturan");
  await expect(guru).toHaveURL(/\/profil/);
  await guru.goto("/pengaturan/akun");
  await expect(guru).toHaveURL(/\/dashboard/);
});

test("admin menyiapkan sekolah, tahun ajaran, kelas, dan mapel", async () => {
  await admin.goto("/pengaturan/sekolah");
  await admin.getByLabel("Nama sekolah").fill("SMA Negeri 1 Nusantara");
  await admin.getByLabel("Nama kepala sekolah").fill("Dra. Ratna Dewi, M.Pd.");
  await admin.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(admin.getByText("Profil sekolah disimpan.")).toBeVisible();

  await admin.goto("/pengaturan/tahun-ajaran");
  await admin.getByRole("button", { name: "Tahun ajaran" }).click();
  await admin.getByRole("button", { name: "Simpan" }).click();
  await admin.getByRole("button", { name: /Aktifkan semester Ganjil/ }).click();
  await expect(admin.getByText(/Semester Ganjil .* aktif\./)).toBeVisible();

  await admin.goto("/kelas");
  await admin.getByRole("button", { name: "Jenjang" }).click();
  await admin.getByLabel("Nama jenjang").fill("SMA");
  await admin.getByRole("button", { name: "Simpan" }).click();
  await expect(admin.getByRole("heading", { name: "SMA", exact: true })).toBeVisible();
  for (const [i, g] of ["10", "11"].entries()) {
    await admin.getByRole("button", { name: "Tingkatan", exact: true }).click();
    await admin.getByLabel("Nama tingkatan").fill(g);
    await admin.getByLabel("Urutan").fill(String(i));
    await admin.getByRole("button", { name: "Simpan" }).click();
    await expect(admin.getByRole("heading", { name: `Tingkatan ${g}` })).toBeVisible();
  }
  await admin.getByRole("button", { name: "Kelas", exact: true }).first().click();
  await admin.getByLabel("Nama kelas").fill("X-A, X-B, X-C");
  await admin.getByRole("button", { name: "Tambah kelas" }).click();
  await expect(admin.getByRole("link", { name: "X-C" })).toBeVisible();
  await shot(admin, "02-kelas");

  await admin.goto("/mata-pelajaran");
  await admin.getByRole("button", { name: "Tambah mata pelajaran" }).click();
  await admin.getByLabel("Kode").fill("mtk");
  await admin.getByLabel("Nama mata pelajaran").fill("Matematika");
  await admin.getByRole("button", { name: "Simpan" }).click();
  await admin.getByRole("button", { name: "Tugaskan guru" }).click();
  await admin.getByRole("dialog").getByLabel("Guru").selectOption({ label: "Pak Budi Santoso" });
  await admin.getByLabel("X-A").check();
  await admin.getByRole("button", { name: "Tugaskan", exact: true }).click();
  await expect(admin.getByText("Guru ditugaskan ke 1 kelas.")).toBeVisible();
  await shot(admin, "03-mapel");
});

test("impor Excel, tambah manual, cari, edit, ekspor, dan hapus siswa", async () => {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Siswa");
  ws.addRow(["NIS", "Nama Lengkap", "Jenis Kelamin", "Tanggal Lahir", "Kelas"]);
  NAMES.forEach((n, i) => ws.addRow([24001 + i, n, i % 2 ? "L" : "P", new Date(Date.UTC(2010, i, 10 + i)), "X-A"]));
  ws.addRow([24090, "Rani Kusuma", "P", "05/03/2010", "X-B"]);
  ws.addRow([24091, "Salah Kelas", "P", "", "XII-Z"]);
  await wb.xlsx.writeFile(`${TMP}/siswa.xlsx`);
  await admin.goto("/siswa/impor");
  await admin.locator("input[type=file]").setInputFiles(`${TMP}/siswa.xlsx`);
  await expect(admin.getByText('Kelas "XII-Z" belum ada')).toBeVisible();
  await shot(admin, "04-impor");
  await admin.getByRole("button", { name: "Simpan 9 siswa" }).click();
  await expect(admin.getByText("9 siswa baru, 0 diperbarui, 0 gagal.")).toBeVisible();
  expect(sql("select birth_date from students where nis='24002'")).toBe("2010-02-11");

  await admin.goto("/siswa");
  await admin.getByRole("button", { name: "Tambah siswa" }).click();
  await admin.getByLabel("NIS", { exact: false }).first().fill("24099");
  await admin.getByLabel("Nama lengkap").fill("Siswa Sementara");
  await admin.getByLabel("Jenis kelamin").selectOption("L");
  await admin.getByRole("button", { name: "Simpan" }).click();
  await expect(admin.getByText("Siswa ditambahkan.")).toBeVisible();
  await admin.getByLabel("Cari siswa").fill("sementara");
  await expect(admin.getByRole("row")).toHaveCount(2);
  await admin.getByRole("button", { name: "Tindakan untuk Siswa Sementara" }).click();
  await admin.getByRole("menuitem", { name: "Edit" }).click();
  await admin.getByLabel("Alamat").fill("Jl. Melati 5");
  await admin.getByRole("button", { name: "Simpan" }).click();
  await expect(admin.getByText("Data siswa diperbarui.")).toBeVisible();
  expect(sql("select address from students where nis='24099'")).toBe("Jl. Melati 5");
  await admin.getByRole("button", { name: "Tindakan untuk Siswa Sementara" }).click();
  await admin.getByRole("menuitem", { name: "Hapus" }).click();
  await admin.getByRole("button", { name: "Hapus siswa" }).click();
  await expect(admin.getByText("Siswa dihapus.")).toBeVisible();

  await admin.goto("/siswa");
  await shot(admin, "05-siswa");
  await admin.getByRole("button", { name: "Unduh" }).click();
  const dl = admin.waitForEvent("download");
  await admin.getByRole("menuitem", { name: "CSV" }).click();
  await (await dl).saveAs(`${TMP}/siswa.csv`);
  expect(readFileSync(`${TMP}/siswa.csv`, "utf8").trim().split("\r\n")).toHaveLength(10);
});

test("QR massal per kelas tanpa data pribadi", async () => {
  await admin.goto("/siswa/kartu");
  await admin.getByRole("button", { name: "Buat 8 QR" }).click();
  await expect(admin.getByRole("article")).toHaveCount(8);
  await shot(admin, "06-kartu");
  if (SHOT) await admin.pdf({ path: `${SHOT}/kartu.pdf`, preferCSSPageSize: true }).catch(() => {});
  await admin.goto(`/siswa/${sql("select id from students where nis='24090'")}`);
  await admin.getByRole("button", { name: "Buat QR" }).click();
  const dl = admin.waitForEvent("download");
  await admin.getByRole("button", { name: "Unduh PNG" }).click();
  expect((await dl).suggestedFilename()).toBe("qr-24090-rani-kusuma.png");
  expect(sql("select bool_and(token ~ '^[0-9a-f]{40}$') from student_qr_tokens")).toBe("t");
});

test("absensi lewat kamera: berhasil, kelas lain ditolak, tampil langsung di perangkat lain", async () => {
  const token = (nis: string) => `SG1:${sql(`select token from student_qr_tokens t join students s on s.id=t.student_id where nis='${nis}' and revoked_at is null`)}`;
  qrVideo(`${TMP}/kamera.y4m`, [token("24001"), token("24002"), token("24090"), "https://contoh.com"]);
  const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${process.cwd()}/${TMP}/kamera.y4m`],
  });
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1366, height: 860 }, permissions: ["camera"] });
  await loginAs(ctx, "guru@e2e.test");
  const p = await ctx.newPage(); watch(p);
  await p.goto("/absensi");
  await expect(p.getByLabel("Kelas", { exact: false }).last()).toContainText("X-A");
  await p.getByLabel("Mata pelajaran").selectOption({ label: "Matematika" });
  await shot(p, "07-absensi-mulai");
  await p.getByRole("button", { name: "Mulai absensi" }).click();
  await expect(p.getByRole("heading", { name: /Kelas X-A/ })).toBeVisible();

  // Perangkat kedua membuka sesi yang sama sebelum scan dimulai.
  await admin.goto(p.url());
  await expect(admin.getByText("Tersambung langsung")).toBeVisible({ timeout: 20_000 });
  await expect(admin.getByTestId("belum")).toHaveText("8");

  await p.getByRole("button", { name: "Nyalakan kamera" }).click();
  await expect(p.getByText("Bukan siswa kelas ini")).toBeVisible({ timeout: 40_000 });
  await expect(p.getByText("QR tidak dikenal")).toBeVisible({ timeout: 30_000 });
  await expect(p.getByTestId("hadir")).toHaveText("2 / 8");
  await expect(p.getByRole("status").filter({ hasText: "Sudah tercatat" })).toBeVisible({ timeout: 40_000 });
  await shot(p, "08-scanner");
  await expect(admin.getByTestId("hadir")).toHaveText("2 / 8");
  expect(sql("select string_agg(method||':'||status, ',') from attendance_records")).toBe("qr:hadir,qr:hadir");

  await p.getByRole("button", { name: /Matikan/ }).click();
  await p.getByRole("button", { name: /Citra Lestari/ }).click();
  await p.getByRole("dialog").getByText("Sakit").click();
  await p.getByLabel("Catatan").fill("Surat dokter");
  await p.getByRole("button", { name: "Simpan" }).click();
  await expect(p.getByRole("button", { name: /Citra Lestari.*Sakit/ })).toBeVisible();
  await expect(admin.getByRole("button", { name: /Citra Lestari.*Sakit/ })).toBeVisible();

  await p.getByRole("button", { name: "Tutup sesi" }).click();
  await p.getByRole("dialog").getByRole("button", { name: "Tutup sesi" }).click();
  await expect(p.getByText("Sesi ditutup. Rekapnya")).toBeVisible();
  await expect(p.getByTestId("belum")).toHaveText("0");
  await p.getByRole("button", { name: /Dimas Aditya.*Alpa/ }).click();
  await p.getByRole("dialog").getByText("Izin").click();
  await p.getByLabel("Alasan perubahan").fill("Orang tua menelepon");
  await p.getByRole("button", { name: "Simpan" }).click();
  await expect(p.getByRole("button", { name: /Dimas Aditya.*Izin/ })).toBeVisible();
  await p.getByRole("button", { name: /Dimas Aditya/ }).click();
  await p.getByText(/Riwayat perubahan \(2\)/).click();
  await expect(p.getByText("Alpa menjadi Izin")).toBeVisible();
  await browser.close();
});

test("absensi dengan konfirmasi wajah", async () => {
  // Payload dikirim oleh kamera palsu yang sama.
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${process.cwd()}/${TMP}/kamera.y4m`] });
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, permissions: ["camera"] });
  await loginAs(ctx, "guru@e2e.test");
  const p = await ctx.newPage(); watch(p);
  await p.goto("/absensi");
  await p.getByLabel("Nama sesi").fill("Siang");
  await p.getByLabel("Periksa wajah").check();
  await p.getByRole("button", { name: "Mulai absensi" }).click();
  await p.getByRole("button", { name: "Nyalakan kamera" }).click();
  await expect(p.getByRole("dialog", { name: "Apakah ini siswanya?" })).toBeVisible({ timeout: 30_000 });
  expect(sql("select count(*) from attendance_records r join attendance_sessions s on s.id=r.session_id where s.name='Siang'")).toBe("0");
  await p.getByRole("button", { name: "Benar, catat" }).click();
  await expect(p.getByTestId("hadir")).toHaveText("1 / 8");
  await shot(p, "09-scanner-ponsel");
  await browser.close();
});

test("nilai: bobot 100%, hitung otomatis, simpan, laporan, dan unduhan", async () => {
  await guru.goto("/nilai");
  await guru.getByRole("button", { name: "Komponen dan bobot" }).click();
  await guru.getByLabel("Bobot komponen 5, persen").fill("25");
  await expect(guru.getByText("Total 95%, kurang 5%")).toBeVisible();
  await expect(guru.getByRole("button", { name: "Simpan komponen" })).toBeDisabled();
  await guru.getByLabel("Bobot komponen 5, persen").fill("30");
  await shot(guru, "10-komponen");
  await guru.getByRole("button", { name: "Simpan komponen" }).click();
  const input = (c: string, s: string) => guru.getByLabel(`${c}, ${s}`);
  await expect(input("Tugas", NAMES[0])).toBeVisible();
  const comps = ["Tugas", "Kuis", "Praktik", "UTS", "UAS"];
  for (const [i, n] of NAMES.entries()) for (const [j, c] of comps.entries()) await input(c, n).fill(i === 0 ? ["80", "90", "70", "85", "95"][j] : String(62 + ((i * 7 + j * 5) % 36)));
  await expect(guru.getByRole("row", { name: new RegExp(NAMES[0]) })).toContainText("84,5");
  await input("Kuis", NAMES[1]).fill("120");
  await expect(guru.getByText("1 isian tidak sah")).toBeVisible();
  await expect(guru.getByRole("button", { name: "Simpan nilai" })).toBeDisabled();
  await input("Kuis", NAMES[1]).fill("88,5");
  await guru.getByRole("button", { name: "Simpan nilai" }).click();
  await expect(guru.getByText("40 nilai disimpan.")).toBeVisible();
  await expect(guru.getByText("Semua nilai tersimpan")).toBeVisible();
  await guru.getByLabel("Tampilkan peringkat kelas").check();
  await shot(guru, "11-nilai");
  expect(sql("select final_score from final_grades f join students s on s.id=f.student_id where nis='24001'")).toBe("84.50");

  await guru.getByRole("link", { name: "Lihat laporan" }).click();
  await expect(guru.getByRole("heading", { name: "Rekap nilai Matematika" })).toBeVisible();
  await shot(guru, "12-laporan");
  for (const [item, ext] of [["PDF", "pdf"], ["Excel (.xlsx)", "xlsx"]]) {
    await guru.getByRole("button", { name: "Unduh" }).click();
    const dl = guru.waitForEvent("download");
    await guru.getByRole("menuitem", { name: item }).click();
    await (await dl).saveAs(`${TMP}/laporan.${ext}`);
  }
  expect(readFileSync(`${TMP}/laporan.pdf`).subarray(0, 5).toString()).toBe("%PDF-");
  const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(`${TMP}/laporan.xlsx`);
  expect(JSON.stringify(wb.worksheets[0].getSheetValues())).toContain("84.5");
  for (const v of ["kelas", "siswa"]) { await guru.getByLabel("Jenis rekap").selectOption(v); await expect(guru.getByRole("table")).toContainText("84,5"); }
});

test("rekap kehadiran, profil siswa, dashboard, notifikasi, aktivitas", async () => {
  await guru.goto("/rekap-kehadiran");
  await expect(guru.getByRole("row", { name: /Aisyah/ })).toContainText("100%");
  await shot(guru, "13-rekap");
  for (const g of ["kelas", "hari", "minggu", "bulan", "semester"]) { await guru.goto(`/rekap-kehadiran?kelompok=${g}`); await expect(guru.getByRole("table")).toBeVisible(); }
  for (const r of ["harian", "mingguan", "bulanan", "tahun"]) { await guru.goto(`/rekap-kehadiran?rentang=${r}`); await expect(guru.getByRole("row", { name: /Bagas/ })).toBeVisible(); }
  await guru.goto(`/siswa/${sql("select id from students where nis='24001'")}`);
  await expect(guru.getByText("84,5")).toBeVisible();
  await expect(guru.getByRole("heading", { name: "Kartu QR" })).toHaveCount(0);
  await shot(guru, "14-profil");
  const other = await guru.goto(`/siswa/${sql("select id from students where nis='24090'")}`);
  expect(other).toBeTruthy();
  await expect(guru.getByText("Data tidak ditemukan")).toBeVisible();
  await guru.goto("/dashboard");
  await expect(guru.getByText("Total siswa")).toBeVisible();
  await shot(guru, "15-dashboard");
  await guru.keyboard.press("Control+k");
  await guru.getByLabel("Kata kunci").fill("bagas");
  await guru.getByRole("link", { name: /Bagas Prasetyo/ }).last().click();
  await expect(guru.getByRole("heading", { name: "Bagas Prasetyo", level: 1 })).toBeVisible();
  await guru.goto("/notifikasi");
  await guru.getByRole("button", { name: /Penugasan mengajar baru/ }).click();
  await expect(guru).toHaveURL(/mata-pelajaran/);
  await admin.goto("/aktivitas");
  await expect(admin.getByRole("row").nth(1)).toBeVisible();
  await shot(admin, "16-aktivitas");
  await admin.goto("/dashboard");
  await shot(admin, "17-dashboard-admin");
});

test("ponsel: tidak ada halaman yang melebar ke samping", async () => {
  await guru.setViewportSize({ width: 375, height: 760 });
  await admin.setViewportSize({ width: 375, height: 760 });
  const sid = sql("select id from students where nis='24001'"), cid = sql("select id from classes where name='X-A'");
  for (const path of ["/dashboard", "/siswa", `/siswa/${sid}`, "/siswa/kartu", "/siswa/impor", "/kelas", `/kelas/${cid}`, "/mata-pelajaran", "/absensi", "/rekap-kehadiran", "/nilai", "/laporan", "/pengaturan/sekolah", "/pengaturan/tahun-ajaran", "/pengaturan/predikat", "/pengaturan/akun", "/aktivitas", "/notifikasi", "/profil"]) {
    await admin.goto(path);
    await expect(admin.getByRole("heading").first()).toBeVisible();
    const over = await admin.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, path).toBeLessThanOrEqual(0);
    if (["/dashboard", "/nilai", "/siswa"].includes(path)) await shot(admin, `m${path.replace(/\//g, "-")}`);
  }
  await admin.getByRole("button", { name: "Buka menu" }).click();
  await admin.getByRole("dialog").getByRole("link", { name: "Laporan" }).click();
  await expect(admin).toHaveURL(/laporan/);
});

test("logout menutup akses, dan tidak ada error JavaScript sepanjang alur", async () => {
  await admin.setViewportSize({ width: 1366, height: 860 });
  await admin.goto("/dashboard");
  await admin.getByRole("button", { name: "Menu akun" }).click();
  await admin.getByRole("menuitem", { name: "Keluar" }).click();
  await expect(admin).toHaveURL(/\/login/);
  await admin.goto("/siswa");
  await expect(admin).toHaveURL(/\/login/);
  expect(problems).toEqual([]);
});
