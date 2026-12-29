import { mkdirSync } from "node:fs";
import { request } from "node:https";
import { chromium, devices, expect, test, type Page } from "@playwright/test";
import { createUser, PASSWORD, sql } from "../integration/helpers";
import { loginAs, qrVideo } from "../e2e/support";

const TMP = "tests/e2e/.tmp";
const TOKEN = "a".repeat(40);
let alamat = "";
const daftar = async (p: Page, nama: string, email: string) => {
  await p.getByLabel("Nama lengkap").fill(nama);
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Kata sandi").fill(PASSWORD);
  await p.getByRole("button", { name: "Buat akun" }).click();
};
/** Seperti pengguna sungguhan: melewati peringatan sertifikat di Chrome, bukan mematikannya. */
async function lewatiPeringatan(p: Page, url: string) {
  await p.goto(url).catch(() => {});
  await p.locator("#details-button").click();
  await Promise.all([p.waitForURL(/\/login/), p.locator("#proceed-link").click()]);
}
const minta = (host: string, path: string, origin?: string) => new Promise<number>((beres, gagal) => {
  const u = new URL(alamat);
  request({ host: u.hostname, port: u.port, path, rejectUnauthorized: false, headers: { host, ...(origin ? { origin } : {}) } }, (r) => { r.resume(); beres(r.statusCode!); }).on("error", gagal).end();
});

test("HP lewat Wi-Fi: login, kamera, dan absensi langsung muncul di laptop", async ({ page, context }) => {
  alamat = (await (await fetch("http://127.0.0.1:3211/lokal/status")).json()).hp[0];
  expect(alamat).toMatch(/^https:\/\/[\d.]+:3443$/);
  mkdirSync(TMP, { recursive: true });
  qrVideo(`${TMP}/hp.y4m`, [`SG1:${TOKEN}`]);
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL, args: ["--no-proxy-server", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${process.cwd()}/${TMP}/hp.y4m`] });
  const hp = await browser.newContext({ ...devices["Pixel 7"], locale: "id-ID", timezoneId: "Asia/Jakarta" });
  const p = await hp.newPage();

  // Akun pertama tidak boleh direbut dari jaringan.
  await lewatiPeringatan(p, alamat);
  await daftar(p, "Penyusup", "penyusup@uji.test");
  await expect(p.getByRole("alert").first()).toContainText("administrator di laptop");
  expect(sql("select count(*) from auth.users")).toBe("0");

  sql("select private.jadikan_admin('admin@uji.test')");
  await createUser("admin@uji.test", "Bu Ratna");
  sql("insert into account_invitations (email, role) values ('undangan@uji.test', 'administrator')");
  sql("insert into academic_years (name, start_date, end_date, is_active) values ('2000/2099', '2000-01-01', '2099-12-31', true)");
  sql("insert into semesters (academic_year_id, term, start_date, end_date, is_active) select id, 1, '2000-01-01', '2099-06-30', true from academic_years");
  sql("insert into education_levels (name) values ('SMA')");
  sql("insert into grades (education_level_id, name) select id, '10' from education_levels");
  sql("insert into classes (grade_id, academic_year_id, name) select g.id, y.id, 'X-A' from grades g, academic_years y");
  sql("insert into students (nis, full_name, gender) values ('1', 'Aisyah Putri', 'P')");
  sql("insert into class_enrollments (student_id, class_id, academic_year_id) select s.id, c.id, c.academic_year_id from students s, classes c");
  sql(`insert into student_qr_tokens (student_id, token) select id, '${TOKEN}' from students`);

  // Email undangan yang didaftarkan orang lain dari jaringan tidak langsung mendapat akses.
  await p.goto(`${alamat}/login`);
  await p.getByRole("button", { name: "Daftar" }).click();
  await daftar(p, "Mengaku Admin", "undangan@uji.test");
  await expect(p).toHaveURL(`${alamat}/menunggu`);
  expect(sql("select role || '/' || status from profiles where email = 'undangan@uji.test'")).toBe("guru/menunggu");
  await p.getByRole("button", { name: "Keluar" }).click();
  await expect(p).toHaveURL(`${alamat}/login`);

  // Masuk, buka sesi, dan pindai dari HP.
  await p.getByLabel("Email").fill("admin@uji.test");
  await p.getByLabel("Kata sandi").fill(PASSWORD);
  await p.getByRole("button", { name: "Masuk" }).click();
  await expect(p).toHaveURL(`${alamat}/dashboard`);
  await p.goto(`${alamat}/absensi`);
  await p.getByRole("button", { name: "Mulai absensi" }).click();
  await expect(p.getByRole("heading", { name: /Kelas X-A/ })).toBeVisible();
  await expect(p.getByText("Tersambung langsung")).toBeVisible({ timeout: 15_000 });

  await loginAs(context, "admin@uji.test");
  await page.goto(new URL(p.url()).pathname);
  await expect(page.getByText("Tersambung langsung")).toBeVisible({ timeout: 15_000 });
  await p.getByRole("button", { name: "Nyalakan kamera" }).click();
  await expect(p.getByTestId("hadir")).toHaveText("1 / 1", { timeout: 30_000 });
  await expect(page.getByTestId("hadir")).toHaveText("1 / 1");
  expect(sql("select method || '/' || status from attendance_records")).toBe("qr/hadir");
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/hp-absensi.png` });

  await page.goto("/hp");
  await expect(page.getByTestId("alamat")).toHaveText(alamat);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/hp-halaman.png` });
  await p.goto(`${alamat}/hp`);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await browser.close();
});

test("pintu HP menolak alamat dan situs lain", async () => {
  const host = new URL(alamat).host;
  expect(await minta(host, "/login")).toBe(200);
  expect(await minta("jahat.test", "/login")).toBe(403);
  expect(await minta(host, "/rest/v1/students", "https://jahat.test")).toBe(403);
  expect(await minta(host, "/lokal/status")).toBe(404);
  expect(await minta(host, "/rest/v1/students?select=nis")).toBe(403);
  // Halaman dan layanan data biasa tetap tertutup dari jaringan.
  for (const port of [3210, 3211]) await expect(fetch(`http://${new URL(alamat).hostname}:${port}/`)).rejects.toThrow();
});
