/** Pintu untuk HP di Wi-Fi yang sama. Harus HTTPS karena Chrome hanya mengizinkan kamera di alamat yang terenkripsi. */
import { createPrivateKey, generateKeyPairSync, randomBytes, sign, X509Certificate } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import path from "node:path";

// ------------------------------------------------------------ Sertifikat
const der = (tag, ...isi) => {
  const b = Buffer.concat(isi), n = b.length;
  return Buffer.concat([Buffer.from(n < 128 ? [tag, n] : n < 256 ? [tag, 0x81, n] : [tag, 0x82, n >> 8, n & 255]), b]);
};
const hex = (s) => Buffer.from(s, "hex"), SEQ = 0x30;
/** Node.js tidak punya pembuat sertifikat, jadi disusun langsung: ECDSA P-256, ditandatangani sendiri. */
function buatSertifikat(tahun = 5) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const algo = der(SEQ, der(6, hex("2a8648ce3d040302")));
  const nama = der(SEQ, der(0x31, der(SEQ, der(6, hex("550403")), der(0x0c, Buffer.from("MTeacher")))));
  const waktu = (t) => der(0x17, Buffer.from(`${new Date(t).toISOString().replace(/[-:T]/g, "").slice(2, 14)}Z`));
  const seri = randomBytes(16); seri[0] = (seri[0] & 0x7f) | 0x40;
  const san = der(SEQ, der(6, hex("551d11")), der(4, der(SEQ, der(0x82, Buffer.from("mteacher.local")))));
  const isi = der(SEQ, der(0xa0, der(2, Buffer.from([2]))), der(2, seri), algo, nama, der(SEQ, waktu(Date.now() - 86400000), waktu(Date.now() + tahun * 365 * 86400000)), nama,
    publicKey.export({ type: "spki", format: "der" }), der(0xa3, der(SEQ, san)));
  const cert = der(SEQ, isi, algo, der(3, Buffer.from([0]), sign("sha256", isi, privateKey)));
  return { cert: `-----BEGIN CERTIFICATE-----\n${cert.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END CERTIFICATE-----\n`, key: privateKey.export({ type: "pkcs8", format: "pem" }) };
}

/** Disimpan supaya HP tidak perlu menyetujui ulang setiap hari. */
export function sertifikat(folder) {
  const file = path.join(folder, "sertifikat-hp.pem");
  if (existsSync(file)) {
    try {
      const teks = readFileSync(file, "utf8"), cert = new X509Certificate(teks);
      if (new Date(cert.validTo) > Date.now() + 86400000 && cert.checkPrivateKey(createPrivateKey(teks))) return { cert: teks, key: teks };
    } catch { /* rusak: dibuat ulang */ }
  }
  const s = buatSertifikat();
  writeFileSync(file, s.key + s.cert, { mode: 0o600 });
  return s;
}

// ---------------------------------------------------------------- Alamat
const MAYA = /vethernet|virtualbox|vmware|wsl|docker|hyper-v|tailscale|zerotier|vpn|bluetooth|^(utun|bridge|vmenet|feth)\d/i;
/** Alamat laptop di jaringan. Dibaca setiap kali karena bisa berganti saat pindah Wi-Fi. */
export function alamatJaringan() {
  const semua = Object.entries(networkInterfaces()).flatMap(([nama, a]) => (a ?? []).filter((x) => x.family === "IPv4" && !x.internal && !x.address.startsWith("169.254.")).map((x) => ({ nama, ip: x.address })));
  const nilai = ({ nama, ip }) => (MAYA.test(nama) ? 10 : 0) + (ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 5);
  return semua.sort((a, b) => nilai(a) - nilai(b)).map((x) => x.ip);
}

// ---------------------------------------------------------------- Server
const LAYANAN = /^\/(?:auth|rest|realtime)\/v1\//;
const PUTUS = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-authorization", "te", "trailer"]);

/** Permintaan data dilayani langsung, sisanya diteruskan ke halaman aplikasi di 127.0.0.1. */
export async function bukaPintuHp({ folderData, port, portAplikasi, jawab, pasangSiaran }) {
  const alamat = () => alamatJaringan().map((ip) => `https://${ip}:${port}`);
  // Hanya alamat laptop ini sendiri yang diterima, supaya situs lain tidak bisa menumpang.
  const boleh = (req) => { const h = `https://${req.headers.host}`; return alamat().includes(h) && (!req.headers.origin || req.headers.origin === h); };

  const server = createServer({ ...sertifikat(folderData), minVersion: "TLSv1.2" }, (req, res) => {
    if (!boleh(req)) { res.writeHead(403).end(); return; }
    if (LAYANAN.test(req.url)) { void jawab(req, res, true); return; }
    if (req.url.startsWith("/lokal/")) { res.writeHead(404).end(); return; }
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !PUTUS.has(k) && !k.startsWith("x-forwarded-") && k !== "forwarded" && !k.startsWith("x-middleware-")));
    Object.assign(headers, { "x-forwarded-proto": "https", "x-forwarded-host": req.headers.host });
    const terus = request({ host: "127.0.0.1", port: portAplikasi, path: req.url, method: req.method, headers }, (r) => {
      const h = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !PUTUS.has(k)));
      if (h.location) h.location = String(h.location).replace(/^https?:\/\/([^/]+)/, (utuh, tuan) => ([req.headers.host, `127.0.0.1:${portAplikasi}`, `localhost:${portAplikasi}`].includes(tuan) ? "" : utuh)) || "/";
      res.writeHead(r.statusCode, h);
      r.pipe(res);
      r.on("error", () => res.destroy());
    });
    terus.on("error", () => { if (res.headersSent) res.destroy(); else res.writeHead(502, { "content-type": "text/plain; charset=utf-8" }).end("MTeacher di laptop belum siap. Coba lagi sebentar."); });
    res.on("close", () => terus.destroy());
    req.pipe(terus);
  });
  pasangSiaran(server, boleh);
  await new Promise((beres, gagal) => { server.once("error", gagal); server.listen(port, "0.0.0.0", beres); });
  return { server, alamat };
}
