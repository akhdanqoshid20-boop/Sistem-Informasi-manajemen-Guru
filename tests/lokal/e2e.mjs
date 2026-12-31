/** Seluruh tes antarmuka terhadap paket versi komputer. Jalankan npm run paket lebih dulu. */
import { spawn, spawnSync } from "node:child_process";

const env = { ...process.env };
async function uji(perintah) {
  const server = spawn(process.execPath, ["tests/lokal/server-uji.mjs", "aplikasi"], { env, stdio: ["ignore", "pipe", "inherit"] });
  server.stdout.on("data", (d) => { if (!/SIAP/.test(d)) process.stdout.write(d); });
  for (let i = 0; ; i++) { if (await fetch("http://127.0.0.1:3210/login").then((r) => r.ok).catch(() => false)) break; if (i > 60) throw new Error("Server tes tidak menyala."); await new Promise((r) => setTimeout(r, 500)); }
  const r = spawnSync("npx", perintah, { env, stdio: "inherit", shell: process.platform === "win32" });
  server.kill(); await new Promise((b) => server.once("exit", b));
  if (r.status) process.exitCode = 1;
}
const hanya = process.argv[2];
if (!hanya || hanya === "masuk") await uji(["playwright", "test", "tests/lokal/masuk", "--trace", "off"]);
if (!hanya || hanya === "hp") await uji(["playwright", "test", "tests/lokal/hp", "--trace", "off"]);
if (!hanya || hanya === "database") await uji(["vitest", "run", "--project", "integration"]);
if (!hanya || hanya === "alur") await uji(["playwright", "test", "tests/e2e", "--trace", "off"]);
