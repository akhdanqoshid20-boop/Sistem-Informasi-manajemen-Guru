/** Titik mulai SIM GURU di hosting Node.js (cPanel, Plesk, VPS). Isi konfigurasi.env lebih dulu. */
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const CONTOH = { url: "https://proyek-anda.supabase.invalid", key: "sb_publishable_ISI_KEY_ANDA_NANTI" };
const SERVER = path.join(__dirname, "server");
const CATATAN = path.join(SERVER, ".konfigurasi-terpasang.json");

function bacaFile() {
  const file = path.join(__dirname, "konfigurasi.env");
  if (!fs.existsSync(file)) return {};
  const baris = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  return Object.fromEntries(baris.map((b) => b.match(/^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
}

function rahasia(key) {
  if (key.startsWith("sb_secret_")) return true;
  try { return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "service_role"; } catch { return false; }
}

function konfigurasi() {
  const isi = { ...bacaFile(), ...process.env };
  const url = (isi.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (isi.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (!/^https?:\/\/[\w.:-]+$/.test(url) || /ID-PROYEK-ANDA/.test(url)) throw new Error("NEXT_PUBLIC_SUPABASE_URL belum diisi dengan benar. Contoh: https://abcdefgh.supabase.co");
  if (rahasia(key)) throw new Error("Key yang diisi adalah key RAHASIA. Pakai publishable key, lalu ganti key rahasia itu di Supabase bila sempat tersebar.");
  if (!/^[\w.-]{20,}$/.test(key) || /GANTI_DENGAN/.test(key)) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi dengan benar. Key ini diawali sb_publishable_");
  return { url, key };
}

/** Next.js menanam kedua nilai saat build, jadi nilai contoh di paket ditukar dengan milik Anda. */
function pasang(baru) {
  const lama = fs.existsSync(CATATAN) ? JSON.parse(fs.readFileSync(CATATAN, "utf8")) : CONTOH;
  if (lama.url === baru.url && lama.key === baru.key) return;
  const tulis = (file, teks) => { fs.writeFileSync(`${file}.${process.pid}`, teks); fs.renameSync(`${file}.${process.pid}`, file); };
  for (const f of fs.readdirSync(path.join(SERVER, ".next"), { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.(js|json|html|rsc|body)$/.test(f.name)) continue;
    const file = path.join(f.parentPath || f.path, f.name);
    const teks = fs.readFileSync(file, "utf8");
    const hasil = teks.replaceAll(lama.url, baru.url).replaceAll(lama.key, baru.key);
    if (hasil !== teks) tulis(file, hasil);
  }
  tulis(CATATAN, JSON.stringify(baru));
}

try {
  pasang(konfigurasi());
  process.env.NODE_ENV = "production";
  process.env.HOSTNAME = process.env.SIMGURU_HOST || "0.0.0.0";
  process.chdir(SERVER);
  require(path.join(SERVER, "server.js"));
} catch (error) {
  console.error(`SIM GURU belum bisa berjalan: ${error.message}`);
  const pesan = /SUPABASE|RAHASIA/.test(error.message) ? error.message : "Lihat log aplikasi di panel hosting.";
  http.createServer((_, res) => {
    res.writeHead(503, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width"><title>SIM GURU</title><body style="font:16px/1.6 system-ui;max-width:36rem;margin:15vh auto;padding:0 1rem;color:#14305c"><h1>Hampir selesai</h1><p>${pesan}</p><p>Perbaiki file <b>konfigurasi.env</b>, lalu mulai ulang aplikasinya.</p>`);
  }).listen(process.env.PORT || 3000);
}
