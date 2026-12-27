/**
 * Cadangan dan pemulihan data SIM GURU (tabel public + akun login).
 *   npm run cadangkan
 *   npm run pulihkan -- backup/nama-file.json.gz [--timpa]
 * Alamat database dibaca dari SUPABASE_DB_URL (.env.cadangan). Jangan pernah commit nilainya.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { gunzipSync, gzipSync } from "node:zlib";
import pg from "pg";

const FORMAT = 1;
const AUTH = ["auth.users", "auth.identities"];
const LOT = 1000;
const stop = (message) => { throw new Error(message); };
const quote = (name) => name.split(".").map((part) => `"${part.replaceAll('"', '""')}"`).join(".");

async function connect() {
  if (existsSync(".env.cadangan")) process.loadEnvFile(".env.cadangan");
  const url = process.env.SUPABASE_DB_URL ?? stop("SUPABASE_DB_URL belum diisi. Buat file .env.cadangan, lihat docs/backup-restore.md.");
  const host = new URL(url).hostname;
  const local = host === "127.0.0.1" || host === "localhost";
  const ca = process.env.SUPABASE_DB_CA;
  if (!local && !ca) console.warn("Koneksi terenkripsi, tetapi sertifikat server tidak diperiksa. Isi SUPABASE_DB_CA agar diperiksa (docs/backup-restore.md).");
  const db = new pg.Client({ connectionString: url, ssl: local ? false : ca ? { ca: readFileSync(ca, "utf8") } : { rejectUnauthorized: false } });
  await db.connect();
  return { db, host };
}

/** Kolom yang dihitung database sendiri tidak ikut disimpan maupun diisi. */
async function readColumns(db) {
  const { rows } = await db.query(`
    select n.nspname || '.' || c.relname as tabel, array_agg(a.attname::text order by a.attnum) as kolom
    from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
      and (n.nspname = 'public' or n.nspname || '.' || c.relname = any($1))
    group by 1 order by 1`, [AUTH]);
  return new Map(rows.map((r) => [r.tabel, r.kolom]));
}

async function backup() {
  const { db, host } = await connect();
  try {
    // Satu snapshot untuk semua tabel, supaya isinya konsisten walau aplikasi sedang dipakai.
    await db.query("begin isolation level repeatable read read only");
    const tables = {};
    for (const [table, columns] of await readColumns(db)) {
      const { rows } = await db.query(`select to_jsonb(t)::text as baris from (select ${columns.map(quote).join(", ")} from ${quote(table)}) t`);
      tables[table] = { columns, rows: rows.map((r) => r.baris) };
    }
    await db.query("commit");
    mkdirSync("backup", { recursive: true });
    const createdAt = new Date().toISOString();
    const file = `backup/sim-guru-${createdAt.slice(0, 19).replaceAll(":", "")}Z.json.gz`;
    writeFileSync(file, gzipSync(JSON.stringify({ format: FORMAT, createdAt, tables })), { mode: 0o600, flag: "wx" });
    for (const [table, { rows }] of Object.entries(tables)) console.log(`${String(rows.length).padStart(8)}  ${table}`);
    console.log(`\nCadangan dari ${host} tersimpan di ${file}\nFile ini berisi data pribadi siswa. Simpan di tempat yang hanya bisa dibuka orang berwenang.`);
  } finally { await db.end(); }
}

async function restore(file, overwrite) {
  if (!file || !existsSync(file)) stop("Sebutkan file cadangannya, misalnya: npm run pulihkan -- backup/sim-guru-....json.gz");
  const data = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));
  if (data.format !== FORMAT) stop("Format file cadangan tidak dikenali.");
  const { db, host } = await connect();
  try {
    const target = await readColumns(db);
    const publicTables = [...target.keys()].filter((t) => t.startsWith("public."));
    for (const [table, { columns, rows }] of Object.entries(data.tables)) {
      if (!rows.length) continue;
      const known = target.get(table) ?? stop(`Tabel ${table} tidak ada di database tujuan. Jalankan semua migration dulu.`);
      const missing = columns.filter((c) => !known.includes(c));
      // Kolom auth dikelola Supabase dan bisa berbeda antarversi; kolom yang hilang hanya dilewati.
      if (missing.length && table.startsWith("public.")) stop(`Kolom ${missing.join(", ")} tidak ada di ${table}. Jalankan semua migration dulu.`);
    }
    const { rows: [{ jumlah }] } = await db.query("select (select count(*) from auth.users) + (select count(*) from public.students) as jumlah");
    if (Number(jumlah) > 0) {
      if (!overwrite) stop(`Database ${host} sudah berisi akun atau siswa. Tidak ada yang diubah. Tambahkan --timpa bila memang ingin menggantinya.`);
      const ask = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask.question(`SEMUA data di ${host} akan DIHAPUS lalu diganti cadangan ${data.createdAt}.\nKetik TIMPA untuk melanjutkan: `);
      ask.close();
      if (answer.trim() !== "TIMPA") stop("Dibatalkan. Tidak ada yang diubah.");
    }

    await db.query("begin");
    // Trigger dimatikan khusus transaksi ini agar riwayat dan notifikasi tidak tercatat dua kali.
    await db.query("set local session_replication_role = replica");
    await db.query(`truncate ${[...publicTables, ...AUTH].map(quote).join(", ")} cascade`);
    for (const [table, { columns, rows }] of Object.entries(data.tables)) {
      if (!rows.length) continue;
      const used = columns.filter((c) => target.get(table).includes(c)).map(quote).join(", ");
      for (let i = 0; i < rows.length; i += LOT) {
        await db.query(`insert into ${quote(table)} (${used}) select ${used} from jsonb_populate_recordset(null::${quote(table)}, $1::jsonb)`, [`[${rows.slice(i, i + LOT).join(",")}]`]);
      }
      const { rows: [{ n }] } = await db.query(`select count(*)::int as n from ${quote(table)}`);
      if (n !== rows.length) stop(`Jumlah baris ${table} tidak cocok (${n} dari ${rows.length}). Semua perubahan dibatalkan.`);
      console.log(`${String(n).padStart(8)}  ${table}`);
    }
    await db.query("commit");
    console.log(`\nData ${data.createdAt} sudah pulih di ${host}. Semua pengguna perlu login ulang.`);
  } catch (error) {
    await db.query("rollback").catch(() => {});
    throw error;
  } finally { await db.end(); }
}

const [mode, ...args] = process.argv.slice(2);
try {
  if (mode === "simpan") await backup();
  else if (mode === "pulihkan") await restore(args.find((a) => !a.startsWith("--")), args.includes("--timpa"));
  else stop("Pakai: npm run cadangkan, atau npm run pulihkan -- <file>");
} catch (error) {
  console.error(`Gagal: ${error.message}`);
  process.exitCode = 1;
}
