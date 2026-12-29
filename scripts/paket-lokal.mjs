/** Membuat paket-lokal/SIM GURU untuk Windows, lengkap dengan Node.js-nya: npm run paket */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const NODE = "v22.24.0", OUT = "paket-lokal/SIM GURU", SISTEM = `${OUT}/sistem`;
// Data yang sempat dibuat di dalam folder paket tidak boleh ikut terhapus.
if (existsSync(`${OUT}/Data SIM GURU`)) throw new Error(`Pindahkan dulu folder "${OUT}/Data SIM GURU", lalu ulangi.`);
rmSync(OUT, { recursive: true, force: true });
process.loadEnvFile("lokal/lokal.env");
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" });

cpSync(".next/standalone", `${SISTEM}/server`, { recursive: true, dereference: true, filter: (f) => !/[\\/](?:Data SIM GURU|paket-lokal|\.env[^\\/]*)$/.test(f) });
cpSync(".next/static", `${SISTEM}/server/.next/static`, { recursive: true });
if (existsSync("public")) cpSync("public", `${SISTEM}/server/public`, { recursive: true });
for (const d of ["@img", "sharp"]) rmSync(`${SISTEM}/server/node_modules/${d}`, { recursive: true, force: true });

for (const f of ["akun", "hp", "layanan", "mesin", "mulai", "pekerja", "peta-sheet", "rest", "siaran", "spreadsheet", "xlsx"]) cpSync(`lokal/${f}.mjs`, `${SISTEM}/lokal/${f}.mjs`);
cpSync("lokal/database", `${SISTEM}/lokal/database`, { recursive: true });
cpSync("node_modules/ws", `${SISTEM}/node_modules/ws`, { recursive: true });
cpSync("node_modules/@electric-sql/pglite", `${SISTEM}/node_modules/@electric-sql/pglite`, {
  recursive: true,
  // Hanya mesin dan satu ekstensi yang dipakai.
  filter: (f) => !/\.(map|cjs|cts|d\.ts|md)$/.test(f) && (!f.endsWith(".tar.gz") || f.endsWith("pgcrypto.tar.gz")) && !/[\\/]dist[\\/](live|worker|node-postgres|vector|pg_\w+)$/.test(f),
});
const crlf = (dari, ke) => writeFileSync(ke, readFileSync(dari, "utf8").replace(/\r?\n/g, "\r\n"));
crlf("lokal/JALANKAN.bat", `${OUT}/Jalankan SIM GURU.bat`);
crlf("lokal/JALANKAN-HP.bat", `${OUT}/Jalankan SIM GURU + HP.bat`);
crlf("lokal/BACA-DULU.txt", `${OUT}/BACA DULU.txt`);

// Node.js resmi untuk Windows, dicocokkan dengan daftar SHA-256 dari nodejs.org.
const nama = `win-x64/node.exe`, simpan = path.join("paket-lokal", `node-${NODE}.exe`);
const unduh = async (f) => { const r = await fetch(`https://nodejs.org/dist/${NODE}/${f}`); if (!r.ok) throw new Error(`Gagal mengunduh ${f}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
mkdirSync("paket-lokal", { recursive: true });
const sah = (await unduh("SHASUMS256.txt")).toString().split("\n").find((b) => b.endsWith(`  ${nama}`))?.split(" ")[0];
const exe = existsSync(simpan) ? readFileSync(simpan) : await unduh(nama);
if (!sah || createHash("sha256").update(exe).digest("hex") !== sah) throw new Error("Sidik node.exe tidak cocok dengan daftar resmi.");
writeFileSync(simpan, exe);
writeFileSync(`${SISTEM}/node.exe`, exe);
writeFileSync(`${SISTEM}/LISENSI-NODE.txt`, await unduhLisensi());
async function unduhLisensi() { const r = await fetch(`https://raw.githubusercontent.com/nodejs/node/${NODE}/LICENSE`); if (!r.ok) throw new Error("Gagal mengunduh lisensi Node.js"); return Buffer.from(await r.arrayBuffer()); }
console.log(`\nPaket siap di ${OUT}`);
