/** Mesin database di memori (PostgreSQL versi WASM). Aturan, hak akses, dan fungsinya ada di folder database. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/** Akun, peran, dan fungsi dasar yang diandalkan file di folder database. */
const DASAR = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema extensions; create schema auth;
grant usage on schema public, extensions, auth to anon, authenticated;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email)) and email <> ''),
  encrypted_password text,
  raw_user_meta_data jsonb not null default '{}',
  email_confirmed_at timestamptz default now(),
  created_at timestamptz not null default now()
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create publication supabase_realtime;`;

/** Memberi tahu penyimpan Excel dan layar yang sedang terbuka setiap kali data berubah. */
const PEMBERITAHU = `
create schema lokal;
create function lokal.berubah() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform pg_notify('berubah', tg_table_name); return null; end $$;
create function lokal.siarkan() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_notify('siaran', json_build_object('table', tg_table_name, 'type', tg_op,
    'record', case when tg_op <> 'DELETE' then to_json(new) end,
    'old_record', case when tg_op <> 'INSERT' then json_build_object('id', old.id) end)::text);
  return null;
end $$;
do $$ declare t record; begin
  for t in select schemaname s, tablename n from pg_tables where schemaname in ('public', 'auth') loop
    execute format('create trigger zz_berubah after insert or update or delete on %I.%I for each statement execute function lokal.berubah()', t.s, t.n);
  end loop;
  foreach t.n in array array['notifications', 'attendance_records', 'attendance_sessions'] loop
    execute format('create trigger zz_siarkan after insert or update or delete on public.%I for each row execute function lokal.siarkan()', t.n);
  end loop;
end $$;`;

export async function bukaMesin(folderMigrasi) {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(DASAR);
  for (const f of readdirSync(folderMigrasi).filter((n) => n.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(folderMigrasi, f), "utf8"));
  await db.exec(PEMBERITAHU);
  return db;
}

/** Menjalankan pekerjaan sebagai pengguna tertentu, sehingga aturan hak akses per baris (RLS) selalu berlaku. */
export function sebagai(db, userId, kerja) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId, role: "authenticated" } : { role: "anon" })]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return kerja(tx);
  });
}
