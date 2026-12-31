/** Membuat paket-lokal/MTeacher (Windows) dan paket-lokal/macos/MTeacher (Mac chip Apple), lengkap dengan Node.js-nya: npm run paket */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const NODE = "v22.24.0", OUT = "paket-lokal/MTeacher", SISTEM = `${OUT}/sistem`, MAC = "paket-lokal/macos/MTeacher";
// Data yang sempat dibuat di dalam folder paket tidak boleh ikut terhapus.
for (const o of [OUT, MAC]) if (existsSync(`${o}/Data MTeacher`)) throw new Error(`Pindahkan dulu folder "${o}/Data MTeacher", lalu ulangi.`);
rmSync(MAC, { recursive: true, force: true });
rmSync(OUT, { recursive: true, force: true });
process.loadEnvFile("lokal/lokal.env");
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" });

cpSync(".next/standalone", `${SISTEM}/server`, { recursive: true, dereference: true, filter: (f) => !/[\\/](?:Data MTeacher|paket-lokal|\.env[^\\/]*)$/.test(f) });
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
cpSync(OUT, MAC, { recursive: true });
const crlf = (dari, ke) => writeFileSync(ke, readFileSync(dari, "utf8").replace(/\r?\n/g, "\r\n"));
crlf("lokal/JALANKAN.bat", `${OUT}/Jalankan MTeacher.bat`);
crlf("lokal/JALANKAN-HP.bat", `${OUT}/Jalankan MTeacher + HP.bat`);
crlf("lokal/BACA-DULU.txt", `${OUT}/BACA DULU.txt`);
const lf = (dari, ke, mode) => { writeFileSync(ke, readFileSync(dari, "utf8").replace(/\r\n/g, "\n")); chmodSync(ke, mode); };
lf("lokal/JALANKAN.command", `${MAC}/Jalankan MTeacher.command`, 0o755);
lf("lokal/JALANKAN.command", `${MAC}/Jalankan MTeacher + HP.command`, 0o755);
lf("lokal/BACA-DULU-MAC.txt", `${MAC}/BACA DULU.txt`, 0o644);

// Node.js resmi, dicocokkan dengan daftar SHA-256 dari nodejs.org.
const ambil = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`Gagal mengunduh ${url}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const daftar = (await ambil(`https://nodejs.org/dist/${NODE}/SHASUMS256.txt`)).toString().split("\n");
async function resmi(nama, simpan) {
  const file = path.join("paket-lokal", simpan), sah = daftar.find((b) => b.endsWith(`  ${nama}`))?.split(" ")[0];
  const isi = existsSync(file) ? readFileSync(file) : await ambil(`https://nodejs.org/dist/${NODE}/${nama}`);
  if (!sah || createHash("sha256").update(isi).digest("hex") !== sah) throw new Error(`Sidik ${nama} tidak cocok dengan daftar resmi.`);
  writeFileSync(file, isi);
  return file;
}
cpSync(await resmi("win-x64/node.exe", `node-${NODE}.exe`), `${SISTEM}/node.exe`);
const folderMac = `node-${NODE}-darwin-arm64`;
execFileSync("tar", ["-xzf", await resmi(`${folderMac}.tar.gz`, `${folderMac}.tar.gz`), "-C", `${MAC}/sistem`, "--strip-components=2", `${folderMac}/bin/node`]);
chmodSync(`${MAC}/sistem/node`, 0o755);
const lisensi = await ambil(`https://raw.githubusercontent.com/nodejs/node/${NODE}/LICENSE`);
for (const o of [OUT, MAC]) writeFileSync(`${o}/sistem/LISENSI-NODE.txt`, lisensi);
console.log(`\nPaket siap di ${OUT} dan ${MAC}`);
