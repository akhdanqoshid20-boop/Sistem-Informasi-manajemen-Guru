/** Mencoba aplikasi yang sudah terpasang: node tests/desktop/aplikasi.mjs <berkas program> */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { _electron, expect } from "@playwright/test";

const rumah = mkdtempSync(path.join(tmpdir(), "mteacher-app-")), excel = path.join(rumah, "Data MTeacher", "Database MTeacher.xlsx");
const args = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", ...(process.platform === "linux" ? ["--no-sandbox"] : []), ...(process.env.UJI_ARGS ? [process.env.UJI_ARGS] : [])];
async function buka(tujuan) {
  const awal = Date.now();
  const app = await _electron.launch({ executablePath: path.resolve(process.argv[2]), args, env: { ...process.env, MTEACHER_RUMAH: rumah }, timeout: 60_000 });
  const w = await app.firstWindow();
  await w.waitForURL(tujuan, { timeout: 60_000 });
  console.log(`Terbuka dalam ${Date.now() - awal} ms`);
  return { app, w };
}
const isi = async (w) => { await w.getByLabel("Email").fill("uji@contoh.test"); await w.getByLabel("Kata sandi").fill("RahasiaUji123"); };

let { app, w } = await buka(/\/login/);
await w.getByLabel("Nama lengkap").fill("Bu Uji"); await isi(w);
await w.getByRole("button", { name: "Buat akun" }).click();
await w.waitForURL(/\/dashboard/);
if (process.platform === "darwin") {
  const diDock = execFileSync("lsappinfo", ["list"], { encoding: "utf8" }).split(/^\s*\d+\) /m).filter((x) => x.includes("MTeacher.app") && x.includes('type="Foreground"'));
  assert.equal(diDock.length, 1, `Ikon di Dock harus satu:\n${diDock.join("\n")}`);
}
assert.equal(await w.evaluate(() => typeof process + typeof require), "undefinedundefined");
const izin = (minta) => w.evaluate((m) => navigator.mediaDevices.getUserMedia(m).then((s) => { s.getTracks().forEach((t) => t.stop()); return "boleh"; }, (e) => e.name), minta);
assert.equal(await izin({ video: true }), "boleh");
assert.equal(await izin({ audio: true }), "NotAllowedError");
await w.goto("http://127.0.0.1:3210/hp");
await w.getByRole("button", { name: "Izinkan akses dari HP" }).click();
await expect(w.getByTestId("alamat")).toHaveText(/^https:\/\/[\d.]+:3443$/, { timeout: 60_000 });
if (process.env.SHOTS) await w.screenshot({ path: `${process.env.SHOTS}/aplikasi-hp.png` });
await app.close();
assert(existsSync(excel), "File Excel tidak terbentuk");
assert(!(await fetch("http://127.0.0.1:3211/lokal/status").then(() => true, () => false)), "Layanan masih berjalan setelah aplikasi ditutup");

// Data dan sesi masuk bertahan setelah aplikasi ditutup.
({ app, w } = await buka(/\/dashboard/));
await expect(w.getByRole("heading", { level: 1 }).or(w.getByText("Mulai dengan membuat tahun ajaran")).first()).toBeVisible();
await app.close();
assert.deepEqual(readdirSync(rumah), ["Data MTeacher"]);
console.log("Aplikasi lulus.");
