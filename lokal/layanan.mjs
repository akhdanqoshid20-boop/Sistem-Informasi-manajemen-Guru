/** Server data di komputer ini saja (127.0.0.1). Alamat dan bentuk jawabannya mengikuti Supabase karena halaman aplikasi memakai pustaka supabase-js. */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { Akun } from "./akun.mjs";
import { bukaPintuHp } from "./hp.mjs";
import { bukaMesin } from "./mesin.mjs";
import { bacaKatalog, Galat, layani } from "./rest.mjs";
import { siapkanSiaran } from "./siaran.mjs";
import { Spreadsheet } from "./spreadsheet.mjs";

const MAKS = 3 * 1024 * 1024;
async function bacaIsi(req) {
  const bagian = []; let n = 0;
  for await (const b of req) { if ((n += b.length) > MAKS) throw new Galat(413, "PGRST000", "Kiriman terlalu besar."); bagian.push(b); }
  return Buffer.concat(bagian).toString("utf8");
}

export async function mulaiLayanan({ folderData, folderMigrasi, port, portAplikasi, portHp = 0, log = console.log, jeda }) {
  mkdirSync(folderData, { recursive: true });
  const fileKunci = path.join(folderData, "kunci-sesi.txt");
  if (!existsSync(fileKunci)) writeFileSync(fileKunci, randomBytes(32).toString("hex"), { mode: 0o600 });
  const db = await bukaMesin(folderMigrasi);
  const excel = new Spreadsheet(db, folderData, { log, jeda });
  await excel.mulai();
  const katalog = await bacaKatalog(db), akun = new Akun(db, readFileSync(fileKunci, "utf8").trim());

  // Situs lain yang dibuka di browser yang sama tidak boleh memakai server ini.
  const host = new Set([`127.0.0.1:${port}`, `localhost:${port}`]), asal = new Set([`http://127.0.0.1:${portAplikasi}`, `http://localhost:${portAplikasi}`]);
  const boleh = (req) => host.has(req.headers.host) && (!req.headers.origin || asal.has(req.headers.origin));

  let pintu = null;

  async function tangani(req, dariHp) {
    const url = new URL(req.url, "http://lokal"), jalur = url.pathname, token = (req.headers.authorization ?? "").replace(/^Bearer /i, "");
    const json = (status, isi) => ({ status, body: JSON.stringify(isi) });
    if (jalur === "/lokal/status") return json(200, { aplikasi: "MTeacher", ...(await akun.status()), mac: process.platform === "darwin", aplikasi_desktop: !!process.env.MTEACHER_APLIKASI, hp: pintu?.alamat() ?? null });
    if (jalur.startsWith("/auth/v1/")) {
      const isi = req.method === "POST" ? JSON.parse((await bacaIsi(req)) || "{}") : {}, apa = jalur.slice(9);
      if (apa === "token" && req.method === "POST") return json(200, url.searchParams.get("grant_type") === "refresh_token" ? await akun.segarkan(isi.refresh_token) : await akun.masuk(isi.email, isi.password));
      if (apa === "signup" && req.method === "POST") return json(200, await akun.daftar(isi.email, isi.password, isi.data?.full_name, dariHp));
      if (apa === "user" && req.method === "GET") return json(200, await akun.pengguna(token));
      if (apa === "logout") return { status: 204, body: "" };
    }
    if (jalur.startsWith("/rest/v1/")) {
      const orang = akun.periksa(token);
      if (token.split(".").length === 3 && !orang) throw new Galat(401, "PGRST301", "JWT expired");
      const isi = ["POST", "PATCH"].includes(req.method) ? await bacaIsi(req) : "";
      return layani(db, katalog, orang?.sub, { method: req.method, path: decodeURIComponent(jalur.slice(9)), params: url.searchParams, headers: req.headers, body: isi });
    }
    throw new Galat(404, "not_found", "Alamat tidak dikenal.");
  }

  async function jawab(req, res, dariHp = false) {
    const cors = req.headers.origin ? { "access-control-allow-origin": req.headers.origin, vary: "Origin", "access-control-expose-headers": "content-range, x-supabase-api-version" } : {};
    if (req.method === "OPTIONS") { res.writeHead(204, { ...cors, "access-control-allow-methods": "GET,HEAD,POST,PATCH,DELETE", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "", "access-control-max-age": "600" }).end(); return; }
    let r;
    try { r = await tangani(req, dariHp); } catch (e) {
      // PostgreSQL 18 memakai kode 23001 untuk "masih dipakai"; aplikasi mengenal 23503.
      const auth = req.url.startsWith("/auth/"), kode = e.code === "23001" ? "23503" : e.code ?? "XX000", status = e.status ?? (kode === "42501" ? 403 : kode === "23505" || kode === "23503" ? 409 : /^[0-9A-Z]{5}$/.test(kode) ? 400 : 500);
      if (status >= 500) log(`Galat layanan: ${e.message}`);
      r = { status, headers: e.headers, body: JSON.stringify({ code: kode, message: e.message, msg: e.message, ...(auth ? { error_code: kode } : { details: e.detail ?? null, hint: e.hint ?? null }) }) };
    }
    res.writeHead(r.status, { ...cors, "cache-control": "no-store", ...(r.body ? { "content-type": "application/json; charset=utf-8" } : {}), ...(req.url.startsWith("/auth/") ? { "x-supabase-api-version": "2024-01-01" } : {}), ...r.headers });
    res.end(r.body);
  }
  const server = createServer((req, res) => { if (boleh(req)) void jawab(req, res); else res.writeHead(403).end(); });
  const siaran = await siapkanSiaran(db, akun);
  siaran.pasang(server, boleh);
  await new Promise((beres, gagal) => { server.once("error", gagal); server.listen(port, "127.0.0.1", beres); });
  if (portHp) pintu = await bukaPintuHp({ folderData, port: portHp, portAplikasi, jawab, pasangSiaran: siaran.pasang });
  return { db, excel, server, alamatHp: () => pintu?.alamat() ?? [], async tutup() { for (const c of siaran.wss.clients) c.terminate(); for (const s of [server, pintu?.server]) { s?.close(); s?.closeAllConnections(); } await excel.tutup(); await db.close(); } };
}
