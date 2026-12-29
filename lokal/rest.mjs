/** Menerjemahkan permintaan supabase-js menjadi SQL. Hanya bagian PostgREST yang dipakai SIM GURU. */
import { sebagai } from "./mesin.mjs";

export class Galat extends Error {
  constructor(status, code, message, headers) { super(message); Object.assign(this, { status, code, headers }); }
}
const salah = (m) => new Galat(400, "PGRST100", m);
const q = (n) => `"${String(n).replaceAll('"', '""')}"`;
const BATAS = 1000;

/** Daftar tabel, kolom, relasi, dan fungsi. Nama dari permintaan selalu dicocokkan ke sini, tidak pernah langsung menjadi SQL. */
export async function bacaKatalog(db) {
  const kolom = (await db.query(`select c.relname t, a.attname n, format_type(a.atttypid, a.atttypmod) type
    from pg_class c join pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped order by a.attnum`)).rows;
  const fk = (await db.query(`select c.conrelid::regclass::text dari, c.confrelid::regclass::text ke,
      (select json_agg(json_build_array(x.attname, y.attname)) from unnest(c.conkey, c.confkey) k(a, b)
        join pg_attribute x on x.attrelid = c.conrelid and x.attnum = k.a join pg_attribute y on y.attrelid = c.confrelid and y.attnum = k.b) pasangan
    from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace`)).rows;
  const fungsi = (await db.query(`select p.proname n, p.proretset jamak, p.prorettype = 'void'::regtype kosong,
      (select json_agg(json_build_array(p.proargnames[i], format_type(p.proargtypes[i - 1], null)) order by i) from generate_series(1, p.pronargs) i) arg
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows;
  const tabel = new Map();
  for (const k of kolom) { if (!tabel.has(k.t)) tabel.set(k.t, new Map()); tabel.get(k.t).set(k.n, k.type); }
  return { tabel, fk, fungsi: new Map(fungsi.map((f) => [f.n, f])) };
}

/** Memecah teks di pemisah tingkat teratas, dengan menghormati kurung dan tanda kutip. */
function pecah(s, pemisah = ",") {
  const out = []; let dalam = 0, kutip = false, kini = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (kutip) { kini += c; if (c === "\\") kini += s[++i] ?? ""; else if (c === '"') kutip = false; continue; }
    if (c === '"') kutip = true;
    if (c === "(") dalam++;
    if (c === ")") dalam--;
    if (c === pemisah && !dalam) { out.push(kini); kini = ""; } else kini += c;
  }
  if (kini) out.push(kini);
  return out;
}

function bacaSelect(s) {
  return pecah(s).map((bagian) => {
    const m = bagian.trim().match(/^(?:(\w+):)?(\*|\w+)((?:!\w+)*)(?:\((.*)\))?$/s);
    if (!m) throw salah(`Select tidak dikenal: ${bagian}`);
    return { alias: m[1], nama: m[2], inner: m[3].split("!").includes("inner"), anak: m[4] === undefined ? null : bacaSelect(m[4]) };
  });
}

const OP = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
const lepasKutip = (v) => (/^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\(.)/gs, "$1") : v);

class Penyusun {
  constructor(katalog, params) { this.k = katalog; this.nilai = []; this.no = 0; this.params = params; }
  p(v) { this.nilai.push(v); return `$${this.nilai.length}::text`; }
  tipe(t, kolom) {
    const tipe = this.k.tabel.get(t)?.get(kolom);
    if (!tipe) throw new Galat(400, "42703", `column ${t}.${kolom} does not exist`);
    return tipe;
  }

  syarat(t, a, kolom, isi, embed) {
    const m = isi.match(/^(not\.)?(\w+)\.(.*)$/s);
    if (!m) throw salah(`Filter tidak dikenal: ${isi}`);
    const [, bukan, op, v] = m, neg = (s) => (bukan ? `not (${s})` : s);
    if (embed) { if (op === "is" && v === "null") return neg(`${embed.a}.j is null`); throw salah("Filter relasi tidak didukung."); }
    const tipe = this.tipe(t, kolom), kiri = `${a}.${q(kolom)}`;
    if (OP[op]) return neg(`${kiri} ${OP[op]} (${this.p(v)})::${tipe}`);
    if (op === "is" && /^(null|true|false)$/.test(v)) return neg(`${kiri} is ${v}`);
    if (op === "like" || op === "ilike") return neg(`${kiri} ${op} ${this.p(v.replaceAll("*", "%"))}`);
    if (op === "in") {
      const isian = pecah(v.slice(1, -1)).map(lepasKutip);
      return neg(isian.length ? `${kiri} in (${isian.map((x) => `(${this.p(x)})::${tipe}`).join(", ")})` : "false");
    }
    throw salah(`Operator ${op} tidak didukung.`);
  }

  urutan(t, a, isi) {
    return pecah(isi).map((o) => {
      const [k, ...arah] = o.split("."); this.tipe(t, k);
      return `${a}.${q(k)}${arah.includes("desc") ? " desc" : ""}${arah.includes("nullsfirst") ? " nulls first" : arah.includes("nullslast") ? " nulls last" : ""}`;
    }).join(", ");
  }

  relasi(t, tujuan) {
    const cocok = this.k.fk.filter((f) => (f.dari === t && f.ke === tujuan) || (f.dari === tujuan && f.ke === t));
    if (cocok.length !== 1) throw new Galat(400, "PGRST200", `Relasi ${t} ke ${tujuan} tidak tunggal.`);
    const f = cocok[0], satu = f.dari === t;
    return { satu, pasangan: f.pasangan.map(([x, y]) => (satu ? [x, y] : [y, x])) };
  }

  /** Mengembalikan potongan SQL untuk satu tabel beserta relasi yang ikut diambil. */
  susun(t, pilihan, jalur, ikat = "") {
    if (!this.k.tabel.has(t)) throw new Galat(404, "PGRST205", `Tabel ${t} tidak ada.`);
    const a = `t${this.no++}`, kolom = [], gabung = [], di = [], embed = new Map();
    for (const s of pilihan) {
      if (!s.anak) {
        if (s.nama === "*") kolom.push(`${a}.*`);
        else { this.tipe(t, s.nama); kolom.push(`${a}.${q(s.nama)}${s.alias ? ` as ${q(s.alias)}` : ""}`); }
        continue;
      }
      const r = this.relasi(t, s.nama), nama = s.alias ?? s.nama, e = `e${this.no++}`;
      const kunci = (b) => r.pasangan.map(([x, y]) => `${b}.${q(y)} = ${a}.${q(x)}`).join(" and ");
      let isi;
      if (s.anak.length === 1 && s.anak[0].nama === "count") isi = `select json_build_array(json_build_object('count', count(*))) j from public.${q(s.nama)} n where ${kunci("n")}`;
      else {
        const d = this.susun(s.nama, s.anak, [...jalur, nama], kunci);
        isi = r.satu ? `select row_to_json(x) j from (${d.sql} limit 1) x` : `select json_agg(row_to_json(x)) j from (${d.sql}) x`;
      }
      gabung.push(`left join lateral (${isi}) ${e} on true`);
      if (s.inner) di.push(`${e}.j is not null`);
      kolom.push(`${r.satu ? `${e}.j` : `coalesce(${e}.j, '[]'::json)`} as ${q(nama)}`);
      embed.set(nama, { a: e }).set(s.nama, { a: e });
    }
    if (ikat) di.push(ikat(a));
    let order = "";
    const awal = jalur.length ? `${jalur.join(".")}.` : "";
    for (const [kunci, isi] of this.params) {
      if (!kunci.startsWith(awal)) continue;
      const k = kunci.slice(awal.length);
      if (k.includes(".") || ["select", "limit", "offset", "columns", "on_conflict"].includes(k)) continue;
      if (k === "order") order = ` order by ${this.urutan(t, a, isi)}`;
      else if (k === "or") di.push(`(${pecah(isi.slice(1, -1)).map((b) => {
        const m = b.match(/^(\w+)\.((?:not\.)?\w+)\.(.*)$/s);
        if (!m) throw salah(`Filter or tidak dikenal: ${b}`);
        return this.syarat(t, a, m[1], `${m[2]}.${/in$/.test(m[2]) ? m[3] : lepasKutip(m[3])}`);
      }).join(" or ")})`);
      else di.push(this.syarat(t, a, k, isi, embed.get(k)));
    }
    return { a, di, order, sql: `select ${kolom.join(", ")} from public.${q(t)} ${a} ${gabung.join(" ")}${di.length ? ` where ${di.join(" and ")}` : ""}${order}` };
  }
}

const angka = (v) => { const n = Number.parseInt(v ?? "", 10); return Number.isFinite(n) && n >= 0 ? n : null; };

function bungkus(teks, jumlah, tunggal, status = 200) {
  if (!tunggal) return { status, body: teks };
  if (jumlah !== 1) throw new Galat(406, "PGRST116", "Cannot coerce the result to a single JSON object");
  return { status, body: teks.trim().slice(1, -1) };
}

/** req: { method, path, params, headers, body }. Jalur berupa "tabel" atau "rpc/fungsi". */
export function layani(db, katalog, userId, req) {
  const tunggal = (req.headers.accept ?? "").includes("vnd.pgrst.object"), prefer = req.headers.prefer ?? "";
  if (req.path.startsWith("rpc/")) return panggilFungsi(db, katalog, userId, req, tunggal);
  const t = req.path, s = new Penyusun(katalog, req.params);
  const pilihan = bacaSelect(req.params.get("select") ?? "*");

  if (req.method === "GET" || req.method === "HEAD") {
    const { sql } = s.susun(t, pilihan, []);
    const limit = Math.min(angka(req.params.get("limit")) ?? BATAS, BATAS), offset = angka(req.params.get("offset")) ?? 0;
    return sebagai(db, userId, async (tx) => {
      const total = prefer.includes("count=exact") ? Number((await tx.query(`select count(*) n from (${sql}) x`, s.nilai)).rows[0].n) : null;
      const rentang = (n) => ({ "content-range": `${n ? `${offset}-${offset + n - 1}` : "*"}/${total ?? "*"}` });
      if (total !== null && offset > total) throw new Galat(416, "PGRST103", "Requested range not satisfiable", rentang(0));
      if (req.method === "HEAD") return { status: 200, body: "", headers: rentang(Math.max(0, Math.min(limit, total ?? 0))) };
      const r = (await tx.query(`select coalesce(json_agg(row_to_json(x)), '[]')::text j, count(*)::int n from (${sql} limit ${limit} offset ${offset}) x`, s.nilai)).rows[0];
      return { ...bungkus(r.j, r.n, tunggal), headers: rentang(r.n) };
    });
  }

  let sql;
  if (!katalog.tabel.has(t)) throw new Galat(404, "PGRST205", `Tabel ${t} tidak ada.`);
  const isi = req.body ? JSON.parse(req.body) : null;
  if (req.method === "POST") {
    const baris = Array.isArray(isi) ? isi : [isi], kolom = [...new Set(baris.flatMap((b) => Object.keys(b)))];
    kolom.forEach((k) => s.tipe(t, k));
    sql = `insert into public.${q(t)} (${kolom.map(q)}) select ${kolom.map(q)} from json_populate_recordset(null::public.${q(t)}, ${s.p(JSON.stringify(baris))}::json)`;
  } else if (req.method === "PATCH" || req.method === "DELETE") {
    const { a, di } = s.susun(t, [{ nama: "*" }], []);
    if (!di.length) throw new Galat(400, "21000", `${req.method} requires a WHERE clause`);
    if (req.method === "DELETE") sql = `delete from public.${q(t)} ${a} where ${di.join(" and ")}`;
    else {
      const kolom = Object.keys(isi); kolom.forEach((k) => s.tipe(t, k));
      sql = `update public.${q(t)} ${a} set ${kolom.map((k) => `${q(k)} = b.${q(k)}`)} from json_populate_record(null::public.${q(t)}, ${s.p(JSON.stringify(isi))}::json) b where ${di.join(" and ")}`;
    }
  } else throw new Galat(405, "PGRST117", "Metode tidak didukung.");

  return sebagai(db, userId, async (tx) => {
    if (!prefer.includes("return=representation")) { await tx.query(sql, s.nilai); return { status: req.method === "POST" ? 201 : 204, body: "" }; }
    const kembali = pilihan.map((c) => { if (c.anak) throw salah("Relasi pada penulisan tidak didukung."); if (c.nama !== "*") s.tipe(t, c.nama); return c.nama === "*" ? "*" : q(c.nama); });
    const sumber = req.method === "POST" ? "" : `${sql.match(/ (t\d+) /)[1]}.`;
    const r = (await tx.query(`with x as (${sql} returning ${sumber ? kembali.map((k) => sumber + k) : kembali}) select coalesce(json_agg(row_to_json(x)), '[]')::text j, count(*)::int n from x`, s.nilai)).rows[0];
    return bungkus(r.j, r.n, tunggal, req.method === "POST" ? 201 : 200);
  });
}

function panggilFungsi(db, katalog, userId, req, tunggal) {
  const nama = req.path.slice(4), f = katalog.fungsi.get(nama), isi = req.body ? JSON.parse(req.body) : {};
  const arg = new Map(f?.arg ?? []), dipakai = Object.keys(isi);
  if (req.method !== "POST" || !f || dipakai.some((a) => !arg.has(a))) throw new Galat(404, "PGRST202", `Fungsi ${nama} tidak ditemukan.`);
  const dari = dipakai.length ? ` from json_to_record($1::text::json) as p(${dipakai.map((a) => `${q(a)} ${arg.get(a)}`)})` : "";
  const panggil = `public.${q(nama)}(${dipakai.map((a) => `${q(a)} => p.${q(a)}`)})`;
  const nilai = dipakai.length ? [JSON.stringify(isi)] : [];
  return sebagai(db, userId, async (tx) => {
    if (f.jamak) {
      const r = (await tx.query(`select coalesce(json_agg(row_to_json(x)), '[]')::text j, count(*)::int n from (select h.*${dari ? `${dari}, lateral` : " from"} ${panggil} h) x`, nilai)).rows[0];
      return bungkus(r.j, r.n, tunggal);
    }
    const r = (await tx.query(`select ${f.kosong ? `${panggil}::text` : `to_json(${panggil})::text`} j${dari}`, nilai)).rows[0];
    return f.kosong ? { status: 204, body: "" } : { status: 200, body: r.j ?? "null" };
  });
}
