/** Menjaga file Excel dan mesin database selalu sama, dua arah. */
import { execFile } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { JUDUL, LABEL, PANDUAN, TABEL, URUTAN } from "./peta-sheet.mjs";
import { bacaXlsx } from "./xlsx.mjs";

const q = (n) => `"${n}"`, asal = (t) => (t.includes(".") ? t : `public.${t}`);
const label = (t, a) => LABEL[t].replaceAll("%", a);
/** Catatan otomatis: tidak dihitung sebagai bentrokan dengan suntingan di Excel. */
const CATATAN = new Set(["notifications", "audit_logs"]);
/** Di Excel jsonb berupa teks, di database berupa objek; keduanya diterima. */
const isian = (k) => (k.tipe === "jsonb" ? `(x.${q(k.n)} #>> '{}')::jsonb` : `x.${q(k.n)}`);
/** Sidik isi satu sheet, untuk mengetahui sheet mana yang disunting. */
const ringkas = (baris, isi) => { const h = createHash("sha1"); for (const b of baris) h.update(JSON.stringify(isi(b))); return h.digest("hex"); };
const cap = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace("T", " ").replaceAll(":", ".");
export class GalatExcel extends Error { name = "GalatExcel"; }

/** Mengganti nama lama ke nama baru. Kalau yang baru sudah ada, yang lama dibiarkan. */
export function pindahkan(lama, baru) {
  if (!existsSync(lama) || existsSync(baru)) return;
  try { renameSync(lama, baru); } catch (e) {
    if (["EBUSY", "EPERM", "EACCES"].includes(e.code)) throw new GalatExcel(`"${path.basename(lama)}" sedang dibuka. Tutup Excel, lalu jalankan MTeacher lagi.`);
    throw e;
  }
}

/** Memakai folder dari versi SIM GURU. Folder baru yang sudah berisi akun tidak pernah diganti; yang masih kosong disisihkan. */
export function pakaiFolderLama(lama, baru, log = console.log) {
  if (!existsSync(lama)) return;
  if (existsSync(baru)) {
    let kosong = false;
    try { kosong = readdirSync(baru).every((n) => !n.includes("menunggu")) && !bacaXlsx(readFileSync(path.join(baru, "Database MTeacher.xlsx"))).get("Akun Login").slice(1).some((b) => b.sel.some((v) => v != null && v !== "")); } catch { /* tidak terbaca: anggap berisi */ }
    if (!kosong) return log(`"${path.basename(baru)}" sudah berisi data, jadi "${path.basename(lama)}" tidak dipakai.`);
    pindahkan(baru, `${baru} (kosong ${cap()})`);
  }
  pindahkan(lama, baru);
  log(`Data dari "${path.basename(lama)}" sekarang ada di "${path.basename(baru)}".`);
}

/**
 * Windows mengunci file yang dibuka Excel, macOS dan Linux tidak. Tanpa pemeriksaan ini, Excel yang masih memegang
 * isi lama bisa menimpa perubahan dari aplikasi. Selama Excel berjalan di Mac, file utama tidak disentuh.
 */
export async function sedangDibuka(file) {
  if (process.platform === "win32") return false;
  if (existsSync(path.join(path.dirname(file), `.~lock.${path.basename(file)}#`))) return true; // LibreOffice
  return process.platform === "darwin" && new Promise((beres) => execFile("/usr/bin/pgrep", ["-x", "Microsoft Excel"], (e) => beres(!e)));
}

export class Spreadsheet {
  constructor(db, folder, { jeda = 800, log = console.log } = {}) {
    Object.assign(this, { db, folder, jeda, log, kotor: new Set(), diubah: new Set(), dasar: new Map(), tunggu: new Map(), no: 0, terkunci: false, versi: 0, antre: Promise.resolve() });
    this.file = path.join(folder, "Database MTeacher.xlsx");
    this.sementara = path.join(folder, "Database MTeacher (menunggu Excel ditutup).xlsx");
    // Data dari versi yang masih bernama SIM GURU.
    for (const [lama, baru] of [["Database SIM GURU.xlsx", this.file], ["Database SIM GURU (menunggu Excel ditutup).xlsx", this.sementara]]) pindahkan(path.join(folder, lama), baru);
    this.cadangan = path.join(folder, "cadangan");
    mkdirSync(this.cadangan, { recursive: true });
  }

  async mulai() {
    await this.bacaSkema();
    this.pekerja = new Worker(new URL("./pekerja.mjs", import.meta.url), { workerData: { nama: ["Baca Dulu", ...URUTAN] } });
    this.pekerja.on("message", ({ no, buf, galat }) => { const t = this.tunggu.get(no); this.tunggu.delete(no); if (galat) t.gagal(new Error(galat)); else t.beres(Buffer.from(buf)); });
    this.pekerja.on("error", (e) => { for (const t of this.tunggu.values()) t.gagal(e); });
    // Ada salinan yang belum sempat masuk ke file utama karena Excel terbuka: itu data terbaru dari aplikasi.
    if (existsSync(this.sementara)) {
      if (existsSync(this.file)) copyFileSync(this.file, path.join(this.cadangan, `sebelum digabung ${cap()}.xlsx`));
      await this.muat(this.sementara);
    } else if (existsSync(this.file)) { this.cadangkanHarian(); await this.muat(this.file); }
    TABEL.forEach((t) => this.kotor.add(t.tabel));
    await this.db.listen("berubah", (t) => this.tandai(t === "users" ? "auth.users" : t));
    await this.simpan();
    this.detak = setInterval(() => this.periksa(), 2000);
  }

  /** Kolom, tipe, relasi, dan pilihan isian dibaca dari database, jadi ikut berubah kalau skemanya berubah. */
  async bacaSkema() {
    const kolom = (await this.db.query(`select case n.nspname when 'auth' then 'auth.users' else c.relname end t, a.attname n, format_type(a.atttypid, null) tipe,
        a.attnotnull wajib, pg_get_expr(d.adbin, d.adrelid) bawaan, (select json_agg(e.enumlabel order by e.enumsortorder) from pg_enum e where e.enumtypid = a.atttypid) pilihan
      from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
      where n.nspname in ('public', 'auth') and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attgenerated = '' order by a.attnum`)).rows;
    const fk = (await this.db.query(`select c.conrelid::regclass::text t, c.confrelid::regclass::text ke,
        (select attname from pg_attribute where attrelid = c.conrelid and attnum = c.conkey[1]) n from pg_constraint c where c.contype = 'f'`)).rows;
    for (const t of TABEL) {
      const punya = kolom.filter((k) => k.t === t.tabel).map((k) => {
        if (!JUDUL[k.n]) throw new Error(`Judul kolom ${t.tabel}.${k.n} belum ada di peta-sheet.mjs`);
        const induk = fk.find((f) => f.t === t.tabel && f.n === k.n)?.ke;
        return { ...k, induk, uuid: k.tipe === "uuid", angka: /^(numeric|smallint|integer|bigint)/.test(k.tipe) };
      });
      if (!punya.length) throw new Error(`Tabel ${t.tabel} tidak ada.`);
      const utama = punya.filter((k) => !k.uuid && k.n !== "created_at" && k.n !== "updated_at" && k.n !== "singleton");
      // Terlihat: keterangan relasi lalu isian. Tersembunyi di kanan: ID dan stempel waktu.
      t.kolom = [
        ...punya.filter((k) => k.induk && !(t.tabel === "profiles")).map((k) => ({ info: k, judul: JUDUL[k.n], lebar: 28 })),
        ...utama.map((k) => ({ data: k, judul: JUDUL[k.n], lebar: { name: 24, full_name: 30, address: 34, title: 34, body: 40, changes: 50, token: 44, email: 30, encrypted_password: 24 }[k.n] ?? (/timestamp/.test(k.tipe) ? 30 : 17) })),
        ...punya.filter((k) => !utama.includes(k)).map((k) => ({ data: k, judul: k.induk ? `ID ${JUDUL[k.n]}` : JUDUL[k.n], lebar: 38, sembunyi: true })),
      ];
      t.data = t.kolom.filter((k) => k.data).map((k) => k.data);
      t.urut = 2 + URUTAN.indexOf(t.sheet);
    }
  }

  tandai(tabel) {
    this.kotor.add(tabel); this.diubah.add(tabel);
    this.jadwal ??= setTimeout(() => { this.jadwal = null; void this.simpan().catch((e) => this.log(`Gagal menyimpan ke Excel: ${e.message}`)); }, Math.max(this.jeda, Math.min(15000, (this.lama ?? 0) * 4))); // data makin besar, makin jarang menulis
  }

  /** Semua baca dan tulis file bergiliran supaya tidak saling menimpa. */
  giliran(kerja) { const p = this.antre.then(kerja); this.antre = p.catch(() => {}); return p; }

  async potret(daftar) {
    return this.db.transaction(async (tx) => {
      await tx.exec("select set_config('timezone', (select timezone from public.schools limit 1), true)");
      const out = [];
      for (const t of daftar) {
        const gabung = [], sel = t.kolom.map((k, i) => {
          if (k.info) {
            // offset 0: label induk dihitung sekali per induk, bukan sekali per baris.
            gabung.push(`left join (select i.id, ${label(k.info.induk, "i")} l from ${asal(k.info.induk)} i offset 0) k${i} on k${i}.id = x.${q(k.info.n)}`);
            return `k${i}.l`;
          }
          const n = `x.${q(k.data.n)}`;
          return k.data.angka ? n : k.data.tipe === "boolean" ? `case ${n} when true then 'Ya' when false then 'Tidak' end` : k.data.tipe === "jsonb" ? `case when ${n} is null then null when length(${n}::text) < 32000 then ${n}::text else '{}' end` : `${n}::text`;
        });
        const j = (await tx.query(`select coalesce(json_agg(json_build_array(${sel}) order by x.created_at, x.id), '[]')::text j from ${asal(t.tabel)} x ${gabung.join(" ")}`)).rows[0].j;
        out.push({ t, baris: JSON.parse(j) });
      }
      return out;
    });
  }

  sidik(t, baris) { return ringkas(baris, (b) => t.kolom.map((k, i) => (k.data ? b[i] ?? null : 0))); }

  simpan() { return this.giliran(() => this.#simpan()); }
  async #simpan() {
    if (await this.#adaDariLuar()) await this.#gabung();
    if (this.kotor.size) {
      const mulai = Date.now();
      // Keterangan di sheet lain ikut diperbarui kalau data induknya berubah.
      const perlu = new Set(this.kotor);
      for (const t of TABEL) if (t.kolom.some((k) => k.info && perlu.has(k.info.induk))) perlu.add(t.tabel);
      const kotor = [...this.kotor]; this.kotor.clear();
      try {
        const isi = await this.potret(TABEL.filter((t) => perlu.has(t.tabel)));
        this.calon = new Map([...(this.calon ?? []), ...isi.map(({ t, baris }) => [t.tabel, this.sidik(t, baris)])]);
        const kirim = isi.map(({ t, baris }) => ({ urut: t.urut, baris, kolom: t.kolom.map((k) => ({ judul: k.judul, lebar: k.lebar, sembunyi: k.sembunyi, info: !!k.info, angka: k.data?.angka, pilihan: k.data?.pilihan ?? (k.data?.tipe === "boolean" ? ["Ya", "Tidak"] : undefined) })) }));
        if (!this.panduan) { kirim.push({ urut: 1, polos: true, kolom: [{ lebar: 110 }], baris: PANDUAN }); this.panduan = true; }
        const no = ++this.no;
        this.buf = await new Promise((beres, gagal) => { this.tunggu.set(no, { beres, gagal }); this.pekerja.postMessage({ no, isi: kirim }); });
      } catch (e) { kotor.forEach((t) => this.kotor.add(t)); throw e; }
      this.belumDitulis = true;
      this.lama = Date.now() - mulai;
    }
    if (this.belumDitulis) this.#tulis(await this.dibuka());
  }

  dibuka() { return sedangDibuka(this.file); }
  #tulis(dibuka) {
    const tmp = path.join(this.folder, ".menyimpan.tmp");
    try {
      if (existsSync(this.file) && this.tertulis && !this.#sama()) return; // baru saja disimpan dari Excel; diproses pada detak berikutnya
      if (dibuka && existsSync(this.file)) throw Object.assign(new Error("Sedang dibuka"), { code: "EBUSY" });
      writeFileSync(tmp, this.buf, { flush: true });
      this.gantiNama(tmp, this.file);
      this.dasar = this.calon; this.#catat(); this.belumDitulis = false; this.diubah = new Set(this.kotor);
      this.versi++;
      rmSync(this.sementara, { force: true });
      if (this.terkunci) { this.terkunci = false; this.log("Excel sudah ditutup. Semua perubahan sudah masuk ke file utama."); }
    } catch (e) {
      if (!["EBUSY", "EPERM", "EACCES"].includes(e.code)) throw e;
      // Excel mengunci file yang sedang dibuka. Data diamankan dulu di file kedua.
      if (this.diubah.size && this.diamankan !== this.buf) { writeFileSync(tmp, this.buf, { flush: true }); renameSync(tmp, this.sementara); this.diamankan = this.buf; }
      if (!this.terkunci) { this.terkunci = true; this.log("File Excel sedang terbuka. Perubahan diamankan dulu dan akan masuk otomatis setelah Excel ditutup."); }
    }
  }
  gantiNama(dari, ke) { renameSync(dari, ke); }

  #stat() { try { const s = statSync(this.file); return `${s.mtimeMs}:${s.size}`; } catch { return null; } }
  #catat() { this.tertulis = this.#stat(); }
  #sama() { return this.#stat() === this.tertulis; }
  async #adaDariLuar() {
    const kini = this.#stat();
    if (!this.tertulis || kini === this.tertulis) return false;
    if (!kini) { this.belumDitulis = true; this.tertulis = null; return false; } // file dihapus: tulis ulang
    return true;
  }

  periksa() {
    if (this.sibuk) return;
    this.sibuk = true;
    void this.giliran(async () => {
      if ((await this.#adaDariLuar()) || this.belumDitulis || this.kotor.size) await this.#simpan();
    }).catch((e) => { if (e.message !== this.galatAkhir) this.log(`Sinkronisasi Excel tertunda: ${e.message}`); this.galatAkhir = e.message; }).finally(() => { this.sibuk = false; });
  }

  /** File diubah dari Excel saat aplikasi berjalan. Sheet yang disunting diambil dari Excel, sisanya dari aplikasi. */
  async #gabung() {
    const stat = this.#stat();
    let buf;
    try { buf = readFileSync(this.file); } catch (e) { if (["EBUSY", "EPERM", "EACCES", "ENOENT"].includes(e.code)) return; throw e; }
    try {
      const luar = this.uraikan(buf);
      const disunting = TABEL.filter((t) => this.sidikLuar(t, luar.get(t.tabel)) !== this.dasar.get(t.tabel));
      if (disunting.length) {
        const bentrok = disunting.filter((t) => !CATATAN.has(t.tabel) && this.diubah.has(t.tabel));
        if (bentrok.length) throw new GalatExcel(`Sheet ${bentrok.map((t) => t.sheet).join(", ")} juga berubah di aplikasi saat Excel terbuka, jadi data dari aplikasi yang dipakai.`);
        await this.isi(luar, new Set(disunting.map((t) => t.tabel)));
        this.log(`Perubahan dari Excel sudah masuk: ${disunting.map((t) => t.sheet).join(", ")}.`);
      }
      for (const t of TABEL) this.dasar.set(t.tabel, this.sidikLuar(t, luar.get(t.tabel)));
    } catch (e) {
      // Kesalahan basis data tetap dianggap file yang tidak sah, bukan alasan untuk berhenti.
      const salinan = `tidak terpakai ${cap()}.xlsx`;
      writeFileSync(path.join(this.cadangan, salinan), buf);
      this.log(`Perubahan dari Excel belum dipakai. ${e.message} Salinannya: ${path.join("cadangan", salinan)}`);
      await this.db.query(`insert into public.notifications (user_id, title, body) select id, 'Perubahan di Excel belum dipakai', $1 from public.profiles where role = 'administrator' and status = 'aktif'`, [`${e.message} Salinan file Anda ada di folder cadangan: ${salinan}`]);
    }
    this.tertulis = stat;
    TABEL.forEach((t) => this.kotor.add(t.tabel));
  }

  async muat(file) {
    const buf = readFileSync(file), luar = this.uraikan(buf);
    await this.isi(luar, new Set(TABEL.map((t) => t.tabel)));
    this.dasar = new Map(TABEL.map((t) => [t.tabel, this.sidikLuar(t, luar.get(t.tabel))]));
    if (file === this.file) this.#catat(); else this.tertulis = this.#stat();
  }

  /** Excel -> Map tabel -> [{ no, nilai: {kolom: teks}, label: {kolom: teks} }] */
  uraikan(buf) {
    const isi = bacaXlsx(buf), hasil = new Map();
    for (const t of TABEL) {
      const sheet = isi.get(t.sheet);
      if (!sheet?.length) throw new GalatExcel(`Sheet "${t.sheet}" tidak ada atau judul kolomnya hilang.`);
      const [kepala, ...baris] = sheet, posisi = new Map(kepala.sel.map((j, i) => [String(j ?? "").trim(), i]));
      const hilang = t.kolom.find((k) => !posisi.has(k.judul));
      if (hilang) throw new GalatExcel(`Kolom "${hilang.judul}" tidak ada di sheet "${t.sheet}".`);
      hasil.set(t.tabel, baris.map(({ no, sel }) => {
        const b = { no, nilai: {}, label: {} };
        for (const k of t.kolom) {
          const v = sel[posisi.get(k.judul)];
          if (k.info) b.label[k.info.n] = v === undefined ? "" : String(v).trim();
          else b.nilai[k.data.n] = ubah(v, k.data, `Sheet "${t.sheet}" baris ${no}, kolom "${k.judul}"`);
        }
        return b;
        // Baris yang hanya tersisa keterangannya dianggap kosong.
      }).filter((b) => Object.values(b.nilai).some((v) => v !== null) || Object.values(b.label).some(Boolean)));
    }
    return hasil;
  }

  sidikLuar(t, baris) {
    return ringkas(baris, ({ nilai }) => t.kolom.map((k) => {
      if (!k.data) return 0;
      const v = nilai[k.data.n];
      return v === null ? null : k.data.angka ? Number(v) : k.data.tipe === "boolean" ? (v === "true" ? "Ya" : "Tidak") : v;
    }));
  }

  /** Mengganti isi database dalam satu transaksi: kalau ada satu baris yang tidak sah, tidak ada yang berubah. */
  async isi(luar, dariLuar) {
    await this.db.transaction(async (tx) => {
      const lama = new Map();
      for (const t of TABEL) if (!dariLuar.has(t.tabel)) lama.set(t.tabel, (await tx.query(`select coalesce(json_agg(row_to_json(x)), '[]')::text j from ${asal(t.tabel)} x`)).rows[0].j);
      const zona = luar.get("schools")[0]?.nilai.timezone;
      if (dariLuar.has("schools") && luar.get("schools").length !== 1) throw new GalatExcel('Sheet "Sekolah" harus berisi tepat satu baris.');
      if (zona) await tx.query("select set_config('timezone', $1, true)", [zona]).catch(() => { throw new GalatExcel('Zona waktu di sheet "Sekolah" tidak dikenal.'); });
      for (const t of TABEL) await tx.exec(`alter table ${asal(t.tabel)} disable trigger user`);
      await tx.exec(`truncate ${TABEL.map((t) => asal(t.tabel)).join(", ")}`);
      for (const t of TABEL) {
        const kolom = t.data.map((k) => q(k.n)).join(", ");
        const pilih = t.data.map((k) => (k.wajib && k.bawaan ? `coalesce(${isian(k)}, ${k.bawaan})` : isian(k))).join(", ");
        const masuk = (json) => tx.query(`insert into ${asal(t.tabel)} (${kolom}) select ${pilih} from json_populate_recordset(null::${asal(t.tabel)}, $1::text::json) x`, [json]);
        if (!dariLuar.has(t.tabel)) {
          await masuk(lama.get(t.tabel)).catch((e) => { throw new GalatExcel(`Data yang dihapus di Excel masih dipakai di sheet "${t.sheet}". (${pesan(e)})`); });
          continue;
        }
        const baris = luar.get(t.tabel);
        await this.#lengkapiInduk(tx, t, baris);
        await tx.exec("savepoint s");
        try { await masuk(JSON.stringify(baris.map((b) => b.nilai))); } catch (e) {
          // Cari baris pertama yang bermasalah supaya pesannya jelas.
          await tx.exec("rollback to savepoint s");
          for (const b of baris) await masuk(JSON.stringify([b.nilai])).catch((x) => { throw new GalatExcel(`Sheet "${t.sheet}" baris ${b.no}: ${pesan(x)}`); });
          throw new GalatExcel(`Sheet "${t.sheet}": ${pesan(e)}`);
        }
      }
      await tx.exec("set constraints all immediate").catch((e) => { throw new GalatExcel(`Isi Excel tidak sah: ${pesan(e)}`); });
      for (const t of TABEL) await tx.exec(`alter table ${asal(t.tabel)} enable trigger user`);
      const admin = (await tx.query("select (select count(*) from auth.users)::int n, (select count(*) from public.profiles where role = 'administrator' and status = 'aktif')::int a")).rows[0];
      if (admin.n && !admin.a) throw new GalatExcel('Harus ada minimal satu administrator aktif di sheet "Guru dan Pengguna".');
    });
  }

  /** Baris baru dari Excel boleh menyebut nama induknya, tanpa ID. */
  async #lengkapiInduk(tx, t, baris) {
    for (const k of t.kolom.filter((x) => x.info)) {
      const n = k.info.n, perlu = baris.filter((b) => b.nilai[n] === null && b.label[n]);
      if (!perlu.length) continue;
      const peta = new Map();
      for (const r of (await tx.query(`select i.id::text id, ${label(k.info.induk, "i")} l from ${asal(k.info.induk)} i`)).rows) { const l = String(r.l).toLowerCase(); peta.set(l, peta.has(l) ? null : r.id); }
      for (const b of perlu) {
        const id = peta.get(b.label[n].toLowerCase());
        if (!id) throw new GalatExcel(`Sheet "${t.sheet}" baris ${b.no}: ${k.judul} "${b.label[n]}" ${id === null ? "ada lebih dari satu" : "tidak ditemukan"}.`);
        b.nilai[n] = id;
      }
    }
    // Tahun ajaran bisa disimpulkan dari kelasnya.
    if (t.data.some((k) => k.n === "academic_year_id") && t.data.some((k) => k.n === "class_id")) {
      const perlu = baris.filter((b) => b.nilai.academic_year_id === null && b.nilai.class_id);
      if (perlu.length) { const peta = new Map((await tx.query("select id::text id, academic_year_id::text y from public.classes")).rows.map((r) => [r.id, r.y])); for (const b of perlu) b.nilai.academic_year_id = peta.get(b.nilai.class_id) ?? null; }
    }
  }

  /** Satu salinan per hari, 30 hari terakhir. */
  cadangkanHarian() {
    const nama = `otomatis ${cap().slice(0, 10)}.xlsx`;
    if (!existsSync(path.join(this.cadangan, nama))) copyFileSync(this.file, path.join(this.cadangan, nama));
    readdirSync(this.cadangan).filter((f) => /^otomatis \d{4}-\d\d-\d\d\.xlsx$/.test(f)).sort().slice(0, -30).forEach((f) => rmSync(path.join(this.cadangan, f)));
  }

  async tutup() {
    clearInterval(this.detak); clearTimeout(this.jadwal);
    await this.simpan();
    await this.pekerja.terminate();
  }
}

function pesan(e) {
  if (e instanceof GalatExcel) return e.message;
  const kolom = JUDUL[e.column];
  switch (e.code) {
    case "23505": return `isinya sama dengan baris lain ${e.detail ? `(${e.detail.match(/=\((.*)\)/)?.[1] ?? ""})` : ""}.`;
    case "23001": case "23503": return "merujuk ke data yang sudah tidak ada di sheet lain.";
    case "23502": return `kolom "${kolom ?? e.column}" wajib diisi.`;
    case "23514": return `ada isian yang tidak sesuai ketentuan (${e.constraint}).`;
    default: return e.message;
  }
}

/** Nilai sel -> teks yang dimengerti database. Excel sering mengubah tanggal menjadi angka seri. */
function ubah(v, k, tempat) {
  if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) return null;
  const gagal = (apa) => { throw new GalatExcel(`${tempat}: "${v}" ${apa}.`); };
  const seri = (n) => new Date(Math.round((n - 25569) * 86400000)).toISOString();
  if (k.tipe === "boolean") {
    if (typeof v === "boolean") return String(v);
    const s = String(v).trim().toLowerCase();
    return ["ya", "true", "1"].includes(s) ? "true" : ["tidak", "false", "0"].includes(s) ? "false" : gagal("harus Ya atau Tidak");
  }
  if (k.angka) { const n = typeof v === "number" ? v : Number(String(v).trim().replace(",", ".")); return Number.isFinite(n) ? String(n) : gagal("bukan angka"); }
  if (k.tipe === "date") {
    if (typeof v === "number") return v > 0 && v < 2958466 ? seri(v).slice(0, 10) : gagal("bukan tanggal");
    const s = String(v).trim(), m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/), iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s.slice(0, 10);
    const d = new Date(`${iso}T00:00:00Z`);
    return /^\d{4}-\d\d-\d\d$/.test(iso) && !Number.isNaN(+d) && d.toISOString().startsWith(iso) ? iso : gagal("bukan tanggal yang sah");
  }
  if (k.tipe.startsWith("timestamp")) {
    if (typeof v === "number") return seri(v).slice(0, 19).replace("T", " ");
    return /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(v.trim()) ? v.trim() : gagal("bukan waktu yang sah");
  }
  if (k.pilihan) { const s = String(v).trim().toLowerCase(), p = k.pilihan.find((x) => x.toLowerCase() === s); return p ?? gagal(`harus salah satu dari: ${k.pilihan.join(", ")}`); }
  if (k.uuid) return /^[0-9a-f-]{36}$/i.test(String(v).trim()) ? String(v).trim().toLowerCase() : gagal("bukan ID yang sah. Kosongkan untuk baris baru");
  if (k.tipe === "jsonb") { try { JSON.parse(v); return String(v); } catch { return gagal("rusak"); } }
  return String(v);
}
