/** Menjalankan paket jadi lewat file yang diklik pengguna: node tests/lokal/paket.mjs <folder MTeacher> */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const folder = path.resolve(process.argv[2]), win = process.platform === "win32", akhiran = win ? ".bat" : ".command";
const DATA = "http://127.0.0.1:3211", excel = path.join(folder, "Data MTeacher", "Database MTeacher.xlsx");
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const kirim = (jalur, isi) => fetch(DATA + jalur, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(isi) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));
const akun = { email: "uji@contoh.test", password: "RahasiaUji123" };

async function buka(nama) {
  const file = path.join(folder, nama + akhiran), env = { ...process.env, MTEACHER_TANPA_BROWSER: "1" }, awal = Date.now();
  const p = win ? spawn(`"${file}"`, { shell: true, env, stdio: ["ignore", "inherit", "inherit"] }) : spawn(file, { env, stdio: "inherit" });
  for (let i = 0; !(await fetch("http://127.0.0.1:3210/login").then((r) => r.ok).catch(() => false)); i++) { assert(i < 120 && p.exitCode === null, "Aplikasi tidak menyala"); await tunggu(500); }
  const status = await (await fetch(`${DATA}/lokal/status`)).json();
  console.log(`${nama}: siap dalam ${Date.now() - awal} ms`, status);
  assert.equal(status.aplikasi, "MTeacher"); assert.equal(status.mac, process.platform === "darwin");
  return { status, tutup: async () => { const selesai = new Promise((r) => p.once("exit", r)); if (win) spawnSync("taskkill", ["/pid", String(p.pid), "/t", "/f"]); else p.kill("SIGHUP"); await selesai; } };
}

let a = await buka("Jalankan MTeacher");
assert.equal(a.status.perlu_admin, true); assert.equal(a.status.hp, null);
assert((await kirim("/auth/v1/signup", { ...akun, data: { full_name: "Uji" } })).access_token);
if (win) await tunggu(5000); // taskkill tidak memberi kesempatan menyimpan
await a.tutup();
assert(statSync(excel).size > 1000); assert.equal(readFileSync(excel).subarray(0, 2).toString(), "PK");

a = await buka("Jalankan MTeacher + HP");
assert.equal(a.status.perlu_admin, false); assert.match(a.status.hp[0], /^https:\/\/[\d.]+:3443$/);
assert((await kirim("/auth/v1/token?grant_type=password", akun)).access_token, "Akun tidak tersimpan");
await a.tutup();
assert(!existsSync(path.join(folder, "Data MTeacher", ".menyimpan.tmp")));
console.log("Paket lulus.");
