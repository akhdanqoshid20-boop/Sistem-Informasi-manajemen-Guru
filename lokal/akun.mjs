/** Login email dan kata sandi yang diperiksa di komputer ini. Meniru bagian Supabase Auth yang dipakai aplikasi. */
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Galat } from "./rest.mjs";

const turunkan = promisify(scrypt), JAM = 3600, SEGAR = 30 * 86400;
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");

async function sandikan(kata) { const garam = randomBytes(16).toString("hex"); return `s1:${garam}:${(await turunkan(kata, garam, 32)).toString("hex")}`; }
async function cocok(kata, simpan) {
  const [v, garam, isi] = (simpan ?? "s1:00:00").split(":"), hasil = await turunkan(kata, garam, 32), asli = Buffer.from(isi ?? "", "hex");
  return v === "s1" && asli.length === 32 && timingSafeEqual(hasil, asli);
}

export class Akun {
  constructor(db, kunci) { this.db = db; this.kunci = kunci; this.gagal = new Map(); }

  #ttd(s) { return createHmac("sha256", this.kunci).update(s).digest("base64url"); }
  #token(isi, umur) { const kini = Math.floor(Date.now() / 1000), s = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ ...isi, iat: kini, exp: kini + umur })}`; return `${s}.${this.#ttd(s)}`; }
  /** Mengembalikan isi token kalau tanda tangan, jenis, dan masa berlakunya benar. */
  periksa(token, jenis = "akses") {
    const [a, b, c] = String(token ?? "").split(".");
    if (!c) return null;
    const x = Buffer.from(c), y = Buffer.from(this.#ttd(`${a}.${b}`));
    if (x.length !== y.length || !timingSafeEqual(x, y)) return null;
    const isi = JSON.parse(Buffer.from(b, "base64url").toString());
    return isi.jenis === jenis && isi.exp > Date.now() / 1000 ? isi : null;
  }

  async #cari(kolom, v) { return (await this.db.query(`select id::text id, email, encrypted_password sandi, raw_user_meta_data meta, email_confirmed_at sah, created_at dibuat from auth.users where ${kolom} = $1`, [v])).rows[0]; }
  #pengguna(u) { return { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.sah, app_metadata: { provider: "email" }, user_metadata: u.meta, created_at: u.dibuat }; }
  /** Potongan sidik kata sandi: sesi lama gugur saat kata sandi diganti. */
  #cap(u) { return this.#ttd(`${u.id}${u.sandi}`).slice(0, 16); }
  #sesi(u) {
    return { access_token: this.#token({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, jenis: "akses", cap: this.#cap(u) }, JAM), token_type: "bearer", expires_in: JAM,
      expires_at: Math.floor(Date.now() / 1000) + JAM, refresh_token: this.#token({ sub: u.id, jenis: "segar", cap: this.#cap(u) }, SEGAR), user: this.#pengguna(u) };
  }
  async #dariToken(token, jenis) {
    const isi = this.periksa(token, jenis), u = isi && await this.#cari("id", isi.sub);
    return u && u.sandi && isi.cap === this.#cap(u) ? u : null;
  }

  async status() { return { perlu_admin: !(await this.db.query("select exists (select 1 from auth.users) a")).rows[0].a }; }

  async masuk(email, kata) {
    const e = String(email ?? "").trim().toLowerCase(), g = this.gagal.get(e);
    if (g && g.n >= 5 && Date.now() - g.pada < 60000) throw new Galat(429, "over_request_rate_limit", "Terlalu sering salah. Tunggu satu menit.");
    const u = await this.#cari("email", e);
    if (!(await cocok(String(kata ?? ""), u?.sandi)) || !u) {
      if (this.gagal.size > 1000) this.gagal.clear();
      this.gagal.set(e, { n: (g && Date.now() - g.pada < 60000 ? g.n : 0) + 1, pada: Date.now() });
      throw new Galat(400, "invalid_credentials", "Email atau kata sandi salah.");
    }
    this.gagal.delete(e);
    return this.#sesi(u);
  }

  /**
   * Pendaftar pertama menjadi administrator. Berikutnya menunggu persetujuan, kecuali sudah didaftarkan admin.
   * Dari HP, siapa pun di Wi-Fi itu bisa mencoba. Jadi akunnya selalu menunggu persetujuan, dan akun pertama
   * serta kata sandi yang dikosongkan hanya bisa diurus di laptop.
   */
  async daftar(email, kata, nama, dariHp = false) {
    const e = String(email ?? "").trim().toLowerCase(), n = String(nama ?? "").trim().slice(0, 150);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || e.length > 200) throw new Galat(400, "validation_failed", "Alamat email tidak valid.");
    if (typeof kata !== "string" || kata.length < 8 || kata.length > 200) throw new Galat(422, "weak_password", "Kata sandi minimal 8 karakter.");
    const sandi = await sandikan(kata);
    await this.db.transaction(async (tx) => {
      const lama = (await tx.query("select id, encrypted_password s from auth.users where email = $1", [e])).rows[0];
      if (lama?.s) throw new Galat(422, "user_already_exists", "Email ini sudah terdaftar. Silakan masuk.");
      if (lama && dariHp) throw new Galat(403, "signup_disabled", "Kata sandi baru untuk akun ini hanya bisa dibuat di laptop.");
      // Kata sandi dikosongkan di Excel = pemilik file meminta kata sandi baru.
      if (lama) { await tx.query("update auth.users set encrypted_password = $2 where id = $1", [lama.id, sandi]); return; }
      if (!n) throw new Galat(400, "validation_failed", "Nama wajib diisi.");
      const pertama = !(await tx.query("select exists (select 1 from auth.users) a")).rows[0].a;
      if (pertama && dariHp) throw new Galat(403, "signup_disabled", "Buat dulu akun administrator di laptop.");
      if (pertama) await tx.query("select private.jadikan_admin($1)", [e]);
      await tx.query("insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3::text::jsonb, case when $4::boolean then now() end)", [e, sandi, JSON.stringify({ full_name: n }), !dariHp]);
    });
    return this.#sesi(await this.#cari("email", e));
  }

  async segarkan(token) {
    const u = await this.#dariToken(token, "segar");
    if (!u) throw new Galat(400, "refresh_token_not_found", "Sesi sudah berakhir. Silakan masuk lagi.");
    return this.#sesi(u);
  }

  async pengguna(token) {
    const u = await this.#dariToken(token, "akses");
    if (!u) throw new Galat(403, "bad_jwt", "Sesi tidak sah.");
    return this.#pengguna(u);
  }
}
