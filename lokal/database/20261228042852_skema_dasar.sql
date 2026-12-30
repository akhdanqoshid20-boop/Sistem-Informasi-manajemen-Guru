-- =====================================================================
-- MTeacher 01: tipe, tabel, constraint, dan index
-- Satu database dipakai untuk satu sekolah.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- Skema privat: tidak diekspos lewat Data API.
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------
-- Tipe enumerasi
-- ---------------------------------------------------------------------
create type public.app_role          as enum ('administrator', 'guru');
create type public.account_status    as enum ('menunggu', 'aktif', 'nonaktif');
create type public.gender            as enum ('L', 'P');
create type public.student_status    as enum ('aktif', 'lulus', 'pindah', 'nonaktif');
create type public.attendance_status as enum ('hadir', 'terlambat', 'izin', 'sakit', 'alpa');
create type public.attendance_method as enum ('qr', 'manual', 'otomatis');
create type public.session_status    as enum ('dibuka', 'ditutup');
create type public.grade_category    as enum ('tugas', 'kuis', 'praktik', 'ulangan_harian', 'uts', 'uas');

-- ---------------------------------------------------------------------
-- 1. Profil sekolah (tepat satu baris)
-- ---------------------------------------------------------------------
create table public.schools (
  id                 uuid primary key default gen_random_uuid(),
  singleton          boolean not null default true unique check (singleton),
  name               text not null check (length(trim(name)) between 1 and 150),
  npsn               text check (npsn ~ '^[0-9]{8}$'),
  address            text,
  phone              text,
  email              text,
  website            text,
  principal_name     text,
  principal_nip      text,
  timezone           text not null default 'Asia/Jakarta'
                     check (timezone in ('Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura')),
  passing_grade      numeric(5,2) not null default 75 check (passing_grade between 0 and 100),
  late_counts_present boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
comment on column public.schools.passing_grade is 'Batas ketuntasan (KKM).';
comment on column public.schools.late_counts_present is 'Terlambat ikut dihitung hadir pada persentase kehadiran.';

-- ---------------------------------------------------------------------
-- 2. Profil pengguna dan undangan akun
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  avatar_url  text,
  nip         text,
  phone       text,
  role        public.app_role not null default 'guru',
  status      public.account_status not null default 'menunggu',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));
create index profiles_status_idx on public.profiles (status, role);

-- Email yang didaftarkan admin lebih dulu akan langsung aktif saat pemiliknya login.
create table public.account_invitations (
  id          uuid primary key default gen_random_uuid(),
  email       text not null check (email = lower(trim(email)) and email like '%_@_%'),
  role        public.app_role not null default 'guru',
  invited_by  uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (email)
);
create index account_invitations_invited_by_idx on public.account_invitations (invited_by);

-- ---------------------------------------------------------------------
-- 3-4. Tahun ajaran dan semester
-- ---------------------------------------------------------------------
create table public.academic_years (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (name ~ '^[0-9]{4}/[0-9]{4}$'),
  start_date  date not null,
  end_date    date not null,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_date > start_date)
);
create unique index academic_years_one_active on public.academic_years (is_active) where is_active;

create table public.semesters (
  id               uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years (id) on delete cascade,
  term             smallint not null check (term in (1, 2)),
  name             text generated always as (case term when 1 then 'Ganjil' else 'Genap' end) stored,
  start_date       date not null,
  end_date         date not null,
  is_active        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (academic_year_id, term),
  unique (id, academic_year_id),
  check (end_date > start_date)
);
create unique index semesters_one_active on public.semesters (is_active) where is_active;

-- ---------------------------------------------------------------------
-- 5-7. Jenjang, tingkatan, kelas
-- ---------------------------------------------------------------------
create table public.education_levels (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(trim(name)) between 1 and 60),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.grades (
  id                 uuid primary key default gen_random_uuid(),
  education_level_id uuid not null references public.education_levels (id) on delete restrict,
  name               text not null check (length(trim(name)) between 1 and 60),
  sort_order         integer not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (education_level_id, name)
);

create table public.classes (
  id                  uuid primary key default gen_random_uuid(),
  grade_id            uuid not null references public.grades (id) on delete restrict,
  academic_year_id    uuid not null references public.academic_years (id) on delete restrict,
  name                text not null check (length(trim(name)) between 1 and 60),
  homeroom_teacher_id uuid references public.profiles (id) on delete set null,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (academic_year_id, name),
  unique (id, academic_year_id)
);
create index classes_grade_idx on public.classes (grade_id);
create index classes_homeroom_idx on public.classes (homeroom_teacher_id);

-- ---------------------------------------------------------------------
-- 8. Siswa dan penempatan kelas per tahun ajaran
-- ---------------------------------------------------------------------
create table public.students (
  id          uuid primary key default gen_random_uuid(),
  nis         text not null unique check (nis ~ '^[A-Za-z0-9./-]{1,30}$'),
  nisn        text unique check (nisn ~ '^[0-9]{10}$'),
  full_name   text not null check (length(trim(full_name)) between 1 and 150),
  gender      public.gender not null,
  birth_place text,
  birth_date  date,
  address     text,
  phone       text,
  email       text,
  status      public.student_status not null default 'aktif',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index students_name_idx on public.students (full_name);
create index students_status_idx on public.students (status);

-- Riwayat kelas tetap utuh saat siswa naik kelas.
create table public.class_enrollments (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id) on delete cascade,
  class_id         uuid not null,
  academic_year_id uuid not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (student_id, academic_year_id),
  foreign key (class_id, academic_year_id)
    references public.classes (id, academic_year_id) on delete restrict
);
create index class_enrollments_class_idx on public.class_enrollments (class_id);

-- ---------------------------------------------------------------------
-- 9. Token QR: acak, tanpa data pribadi, satu aktif per siswa
-- ---------------------------------------------------------------------
create table public.student_qr_tokens (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  token       text not null unique default encode(extensions.gen_random_bytes(20), 'hex'),
  created_by  uuid references public.profiles (id) on delete set null,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index student_qr_tokens_one_active on public.student_qr_tokens (student_id) where revoked_at is null;
create index student_qr_tokens_created_by_idx on public.student_qr_tokens (created_by);

-- ---------------------------------------------------------------------
-- 10-11. Mata pelajaran dan penugasan guru
-- ---------------------------------------------------------------------
create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  code        text not null check (code ~ '^[A-Z0-9-]{1,20}$'),
  name        text not null check (length(trim(name)) between 1 and 100),
  grade_id    uuid references public.grades (id) on delete restrict,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (code)
);
create index subjects_grade_idx on public.subjects (grade_id);
comment on column public.subjects.grade_id is 'Kosong berarti berlaku untuk semua tingkatan.';

create table public.teacher_assignments (
  id               uuid primary key default gen_random_uuid(),
  teacher_id       uuid not null references public.profiles (id) on delete cascade,
  subject_id       uuid not null references public.subjects (id) on delete restrict,
  class_id         uuid not null,
  semester_id      uuid not null,
  academic_year_id uuid not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (teacher_id, subject_id, class_id, semester_id),
  foreign key (class_id, academic_year_id)    references public.classes (id, academic_year_id) on delete restrict,
  foreign key (semester_id, academic_year_id) references public.semesters (id, academic_year_id) on delete restrict
);
create index teacher_assignments_class_idx on public.teacher_assignments (class_id, subject_id, semester_id);
create index teacher_assignments_subject_idx on public.teacher_assignments (subject_id);
create index teacher_assignments_semester_idx on public.teacher_assignments (semester_id);

-- ---------------------------------------------------------------------
-- 12-13. Sesi dan catatan absensi
-- ---------------------------------------------------------------------
create table public.attendance_sessions (
  id                   uuid primary key default gen_random_uuid(),
  class_id             uuid not null,
  subject_id           uuid references public.subjects (id) on delete restrict,
  semester_id          uuid not null,
  academic_year_id     uuid not null,
  session_date         date not null,
  name                 text not null check (length(trim(name)) between 1 and 60),
  late_after           timestamptz,
  require_confirmation boolean not null default false,
  status               public.session_status not null default 'dibuka',
  opened_by            uuid references public.profiles (id) on delete set null,
  closed_by            uuid references public.profiles (id) on delete set null,
  closed_at            timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique nulls not distinct (class_id, subject_id, session_date, name),
  check ((status = 'ditutup') = (closed_at is not null)),
  foreign key (class_id, academic_year_id)    references public.classes (id, academic_year_id) on delete restrict,
  foreign key (semester_id, academic_year_id) references public.semesters (id, academic_year_id) on delete restrict
);
create index attendance_sessions_date_idx on public.attendance_sessions (session_date, class_id);
create index attendance_sessions_semester_idx on public.attendance_sessions (semester_id);
create index attendance_sessions_subject_idx on public.attendance_sessions (subject_id);
create index attendance_sessions_opened_by_idx on public.attendance_sessions (opened_by);
create index attendance_sessions_closed_by_idx on public.attendance_sessions (closed_by);

create table public.attendance_records (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete restrict,
  status      public.attendance_status not null,
  method      public.attendance_method not null,
  recorded_at timestamptz not null default now(),
  recorded_by uuid references public.profiles (id) on delete set null,
  note        text check (length(note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Pencegah absensi ganda yang sesungguhnya ada di sini.
  constraint attendance_records_unik unique (session_id, student_id)
);
create index attendance_records_student_idx on public.attendance_records (student_id);
create index attendance_records_recorded_by_idx on public.attendance_records (recorded_by);
create index attendance_records_recorded_at_idx on public.attendance_records (recorded_at desc);

create table public.attendance_status_history (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete cascade,
  old_status  public.attendance_status,
  new_status  public.attendance_status not null,
  method      public.attendance_method not null,
  note        text,
  changed_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index attendance_history_session_idx on public.attendance_status_history (session_id, created_at desc);
create index attendance_history_student_idx on public.attendance_status_history (student_id);
create index attendance_history_changed_by_idx on public.attendance_status_history (changed_by);

-- ---------------------------------------------------------------------
-- 14-16. Komponen nilai, nilai siswa, predikat
-- ---------------------------------------------------------------------
create table public.grade_components (
  id               uuid primary key default gen_random_uuid(),
  class_id         uuid not null,
  subject_id       uuid not null references public.subjects (id) on delete restrict,
  semester_id      uuid not null,
  academic_year_id uuid not null,
  category         public.grade_category not null,
  name             text not null check (length(trim(name)) between 1 and 60),
  weight           numeric(5,2) not null check (weight > 0 and weight <= 100),
  assessed_on      date not null default current_date,
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint grade_components_nama_unik
    unique (class_id, subject_id, semester_id, name) deferrable initially deferred,
  foreign key (class_id, academic_year_id)    references public.classes (id, academic_year_id) on delete restrict,
  foreign key (semester_id, academic_year_id) references public.semesters (id, academic_year_id) on delete restrict
);
create index grade_components_subject_idx on public.grade_components (subject_id);
create index grade_components_semester_idx on public.grade_components (semester_id);

create table public.student_grades (
  id           uuid primary key default gen_random_uuid(),
  component_id uuid not null references public.grade_components (id) on delete restrict,
  student_id   uuid not null references public.students (id) on delete restrict,
  score        numeric(5,2) not null check (score between 0 and 100),
  graded_by    uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (component_id, student_id)
);
create index student_grades_student_idx on public.student_grades (student_id);
create index student_grades_graded_by_idx on public.student_grades (graded_by);

create table public.grade_settings (
  id          uuid primary key default gen_random_uuid(),
  predicate   text not null unique check (length(trim(predicate)) between 1 and 5),
  min_score   numeric(5,2) not null unique check (min_score between 0 and 100),
  description text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 17. Notifikasi dan jejak audit
-- ---------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  title      text not null,
  body       text not null default '',
  link       text check (link is null or link like '/%'),
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references public.profiles (id) on delete set null,
  action     text not null check (action in ('tambah', 'ubah', 'hapus')),
  entity     text not null,
  entity_id  uuid,
  label      text,
  changes    jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

-- ---------------------------------------------------------------------
-- Data awal: hanya konfigurasi, tidak ada data siswa atau nilai contoh
-- ---------------------------------------------------------------------
insert into public.schools (name) values ('Nama Sekolah');
insert into public.grade_settings (predicate, min_score, description) values
  ('A', 90, 'Sangat baik'),
  ('B', 80, 'Baik'),
  ('C', 75, 'Cukup'),
  ('D', 0,  'Perlu bimbingan');
