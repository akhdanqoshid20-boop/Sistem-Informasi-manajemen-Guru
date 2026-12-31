/** Titik mulai MTeacher versi komputer: layanan data, aplikasi, lalu browser. */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SINI = path.dirname(fileURLToPath(import.meta.url)), AKAR = path.resolve(SINI, "..");
const PORT = 3210, PORT_DATA = 3211, PORT_HP = 3443, HP = process.argv.includes("--hp"), ALAMAT = `http://127.0.0.1:${PORT}`;
const server = path.join(AKAR, "server", "server.js");
// Di paket, folder data ada di sebelah file yang diklik dua kali.
const folderData = process.env.MTEACHER_DATA ?? path.join(existsSync(server) ? path.dirname(AKAR) : AKAR, "Data MTeacher");
const bukaBrowser = () => {
  const url = HP ? `${ALAMAT}/hp` : ALAMAT, perintah = { win32: ["cmd", ["/c", "start", "", url]], darwin: ["open", [url]] }[process.platform];
  if (perintah && !process.env.MTEACHER_TANPA_BROWSER) spawn(...perintah, { detached: true, stdio: "ignore", windowsHide: true }).on("error", () => {}).unref();
};
const log = (s) => console.log(`[${new Date().toTimeString().slice(0, 5)}] ${s}`);

const jalan = await fetch(`http://127.0.0.1:${PORT_DATA}/lokal/status`, { signal: AbortSignal.timeout(2000) }).then((r) => r.json()).catch(() => null);
// Dijalankan oleh aplikasi desktop (desktop/utama.mjs), yang punya jendela sendiri.
const APLIKASI = !!process.env.MTEACHER_APLIKASI;
if (APLIKASI && jalan?.aplikasi === "MTeacher") { console.error("MTeacher versi lain masih berjalan di komputer ini. Tutup dulu, lalu buka lagi."); process.exit(1); }
if (jalan?.aplikasi === "MTeacher") {
  if (HP && !jalan.hp) { console.error("\n  MTeacher sedang berjalan tanpa sambungan HP.\n  Tutup dulu jendela MTeacher yang lama, lalu jalankan lagi file ini.\n"); process.exit(1); }
  console.log("MTeacher sudah berjalan. Membuka browser..."); bukaBrowser(); process.exit(0);
}

if (jalan?.aplikasi === "SIM GURU") { console.error("\n  Versi lama (SIM GURU) masih berjalan. Tutup dulu jendelanya, lalu jalankan MTeacher lagi.\n"); process.exit(1); }
console.log("\n  MTeacher sedang disiapkan, tunggu sebentar...\n");
let layanan;
try {
  const [{ mulaiLayanan }, { pakaiFolderLama }] = await Promise.all([import("./layanan.mjs"), import("./spreadsheet.mjs")]);
  if (!process.env.MTEACHER_DATA) pakaiFolderLama(path.join(path.dirname(folderData), "Data SIM GURU"), folderData, log);
  layanan = await mulaiLayanan({ folderData, folderMigrasi: path.join(SINI, "database"), port: PORT_DATA, portAplikasi: PORT, portHp: HP ? PORT_HP : undefined, log });
} catch (e) {
  console.error(`\n  MTeacher belum bisa dibuka.\n  ${e.code === "EADDRINUSE" ? `Port ${e.port ?? PORT_DATA} sedang dipakai program lain.` : e.message}\n`);
  if (e.name === "GalatExcel" || /Excel/.test(e.message)) console.error(`  File Anda tidak diubah. Perbaiki bagian itu di Excel, atau pakai salinan dari folder:\n  ${path.join(folderData, "cadangan")}\n`);
  process.exit(1);
}

let menutup = false;
async function tutup() {
  if (menutup) return;
  menutup = true;
  log("Menyimpan data ke Excel...");
  await layanan.tutup().catch((e) => log(`Gagal menyimpan: ${e.message}`));
  process.exit(0);
}
for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(s, tutup);
if (APLIKASI) { process.on("message", (m) => { if (m === "tutup") void tutup(); }); process.on("disconnect", tutup); }

if (existsSync(server)) {
  Object.assign(process.env, { NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: String(PORT), NEXT_MANUAL_SIG_HANDLE: "true", NEXT_TELEMETRY_DISABLED: "1" });
  process.chdir(path.dirname(server));
  createRequire(server)(server);
  for (let i = 0; i < 60; i++) { if (await fetch(`${ALAMAT}/login`).then((r) => r.ok).catch(() => false)) break; await new Promise((r) => setTimeout(r, 500)); }
  console.log(`\n  MTeacher siap dipakai di ${ALAMAT}\n  ${HP ? `Di HP (Wi-Fi yang sama): ${layanan.alamatHp()[0] ?? "laptop belum tersambung ke Wi-Fi"}\n  ` : ""}Data tersimpan otomatis di: ${layanan.excel.file}\n\n  Biarkan jendela ini terbuka selama aplikasi dipakai.\n  Untuk berhenti: tekan Ctrl+C, atau tutup jendela ini.\n`);
  if (APLIKASI) process.send("siap"); else bukaBrowser();
} else log(`Layanan data siap di port ${PORT_DATA}. Jalankan aplikasinya dengan: npm run dev`);
