-- =====================================================================
-- MTeacher 04: fungsi yang dipanggil aplikasi (RPC)
-- Setiap fungsi SECURITY DEFINER memeriksa hak akses sendiri di baris awal.
-- Fungsi laporan memakai SECURITY INVOKER sehingga RLS tetap berlaku.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Direktori nama guru (tanpa email/telepon)
-- ---------------------------------------------------------------------
create function public.teacher_directory() returns table (id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name from public.profiles p
   where private.is_active() and p.status = 'aktif' order by p.full_name;
$$;

-- ---------------------------------------------------------------------
-- Akun
-- ---------------------------------------------------------------------
create function public.manage_account(p_user uuid, p_role public.app_role, p_status public.account_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  -- Menjamin selalu tersisa minimal satu admin, dan tidak ada yang mengubah role sendiri.
  if p_user = (select auth.uid()) then
    raise exception 'Anda tidak dapat mengubah peran atau status akun sendiri.' using errcode = '42501';
  end if;
  update public.profiles set role = p_role, status = p_status where id = p_user;
  if not found then raise exception 'Akun tidak ditemukan.' using errcode = 'P0002'; end if;
end $$;

create function public.invite_account(p_email text, p_role public.app_role)
returns text language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email)); v_id uuid; v_status public.account_status;
begin
  perform private.require_admin();
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Alamat email tidak valid.' using errcode = '22023';
  end if;
  select id, status into v_id, v_status from public.profiles where email = v_email;
  if found and v_status <> 'menunggu' then
    raise exception 'Email ini sudah punya akun. Ubah peran atau statusnya dari daftar akun.' using errcode = '23505';
  end if;
  insert into public.account_invitations (email, role, invited_by) values (v_email, p_role, (select auth.uid()))
  on conflict (email) do update set role = excluded.role, invited_by = excluded.invited_by;
  if v_id is not null and exists (select 1 from auth.users where id = v_id and email_confirmed_at is not null) then
    perform private.claim_invitation(v_id, v_email);
    return 'aktif';
  end if;
  return 'terdaftar';
end $$;

-- ---------------------------------------------------------------------
-- Tahun ajaran: dibuat beserta dua semester dalam satu transaksi
-- ---------------------------------------------------------------------
create function public.save_academic_year(
  p_id uuid, p_name text, p_start date, p_second_start date, p_end date
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id;
begin
  perform private.require_admin();
  if not (p_start < p_second_start and p_second_start < p_end) then
    raise exception 'Urutan tanggal harus: mulai, awal semester genap, lalu selesai.' using errcode = '22023';
  end if;
  if exists (select 1 from public.academic_years
              where id is distinct from p_id and daterange(start_date, end_date, '[]') && daterange(p_start, p_end, '[]')) then
    raise exception 'Rentang tanggal bertabrakan dengan tahun ajaran lain.' using errcode = '22023';
  end if;
  if v_id is null then
    insert into public.academic_years (name, start_date, end_date) values (trim(p_name), p_start, p_end) returning id into v_id;
  else
    update public.academic_years set name = trim(p_name), start_date = p_start, end_date = p_end where id = v_id;
    if not found then raise exception 'Tahun ajaran tidak ditemukan.' using errcode = 'P0002'; end if;
  end if;
  insert into public.semesters (academic_year_id, term, start_date, end_date)
  values (v_id, 1, p_start, p_second_start - 1), (v_id, 2, p_second_start, p_end)
  on conflict (academic_year_id, term) do update set start_date = excluded.start_date, end_date = excluded.end_date;
  if exists (select 1 from public.attendance_sessions a join public.semesters s on s.id = a.semester_id
              where s.academic_year_id = v_id and a.session_date not between s.start_date and s.end_date) then
    raise exception 'Ada sesi absensi yang akan berada di luar semesternya. Sesuaikan tanggalnya.' using errcode = '22023';
  end if;
  return v_id;
end $$;

create function public.activate_semester(p_semester uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_year uuid;
begin
  perform private.require_admin();
  select academic_year_id into v_year from public.semesters where id = p_semester;
  if not found then raise exception 'Semester tidak ditemukan.' using errcode = 'P0002'; end if;
  update public.semesters      set is_active = false where is_active and id <> p_semester;
  update public.academic_years set is_active = false where is_active and id <> v_year;
  update public.academic_years set is_active = true  where id = v_year and not is_active;
  update public.semesters      set is_active = true  where id = p_semester and not is_active;
end $$;

-- ---------------------------------------------------------------------
-- Siswa
-- ---------------------------------------------------------------------
create function private.write_student(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_class uuid := nullif(p ->> 'class_id', '')::uuid;
begin
  if v_id is null then
    insert into public.students (nis, nisn, full_name, gender, birth_place, birth_date, address, phone, email, status)
    values (trim(p ->> 'nis'), nullif(trim(p ->> 'nisn'), ''), trim(p ->> 'full_name'), (p ->> 'gender')::public.gender,
            nullif(trim(p ->> 'birth_place'), ''), nullif(p ->> 'birth_date', '')::date, nullif(trim(p ->> 'address'), ''),
            nullif(trim(p ->> 'phone'), ''), nullif(trim(p ->> 'email'), ''),
            coalesce(nullif(p ->> 'status', ''), 'aktif')::public.student_status)
    returning id into v_id;
  else
    update public.students set
      nis = trim(p ->> 'nis'), nisn = nullif(trim(p ->> 'nisn'), ''), full_name = trim(p ->> 'full_name'),
      gender = (p ->> 'gender')::public.gender, birth_place = nullif(trim(p ->> 'birth_place'), ''),
      birth_date = nullif(p ->> 'birth_date', '')::date, address = nullif(trim(p ->> 'address'), ''),
      phone = nullif(trim(p ->> 'phone'), ''), email = nullif(trim(p ->> 'email'), ''),
      status = coalesce(nullif(p ->> 'status', ''), status::text)::public.student_status
    where id = v_id;
    if not found then raise exception 'Siswa tidak ditemukan.' using errcode = 'P0002'; end if;
  end if;
  if v_class is not null then
    perform private.enroll(v_id, v_class);
  end if;
  return v_id;
end $$;

create function private.enroll(p_student uuid, p_class uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_year uuid;
begin
  select academic_year_id into v_year from public.classes where id = p_class;
  if not found then raise exception 'Kelas tidak ditemukan.' using errcode = 'P0002'; end if;
  insert into public.class_enrollments (student_id, class_id, academic_year_id) values (p_student, p_class, v_year)
  on conflict (student_id, academic_year_id) do update set class_id = excluded.class_id
  where public.class_enrollments.class_id <> excluded.class_id;
end $$;

create function public.save_student(p_student jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return private.write_student(p_student);
end $$;

-- Baris yang gagal dilaporkan, baris yang benar tetap masuk. NIS yang sudah ada diperbarui.
create function public.import_students(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb; v_existing public.students; v_new int := 0; v_upd int := 0; v_err jsonb := '[]'; v_msg text;
begin
  perform private.require_admin();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'Maksimal 500 baris per pengiriman.' using errcode = '22023';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      select * into v_existing from public.students where nis = trim(r ->> 'nis');
      if found then
        -- Kolom kosong di file tidak menghapus data yang sudah tersimpan.
        perform private.write_student(
          jsonb_strip_nulls(to_jsonb(v_existing))
          || (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(r) where value <> 'null' and value <> '""')
          || jsonb_build_object('id', v_existing.id));
        v_upd := v_upd + 1;
      else
        perform private.write_student(r - 'id');
        v_new := v_new + 1;
      end if;
    exception
      when unique_violation then
        v_err := v_err || jsonb_build_object('row', r -> 'row', 'nis', r -> 'nis', 'message', 'NIS atau NISN sudah dipakai siswa lain.');
      when others then
        get stacked diagnostics v_msg = message_text;
        v_err := v_err || jsonb_build_object('row', r -> 'row', 'nis', r -> 'nis',
          'message', case when sqlstate in ('P0002', '22023') then v_msg else 'Format data tidak sesuai.' end);
    end;
  end loop;
  return jsonb_build_object('created', v_new, 'updated', v_upd, 'errors', v_err);
end $$;

create function public.enroll_students(p_class uuid, p_students uuid[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare s uuid; n integer := 0;
begin
  perform private.require_admin();
  foreach s in array p_students loop
    perform private.enroll(s, p_class);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- Token QR
-- ---------------------------------------------------------------------
create function public.generate_qr_tokens(p_students uuid[], p_replace boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not private.is_admin() and exists (
    select 1 from unnest(p_students) s where s not in (select private.my_homeroom_student_ids())
  ) then
    raise exception 'Hanya administrator atau wali kelas yang boleh membuat QR siswa ini.' using errcode = '42501';
  end if;
  if p_replace then
    update public.student_qr_tokens set revoked_at = now() where student_id = any (p_students) and revoked_at is null;
  end if;
  insert into public.student_qr_tokens (student_id, created_by)
  select distinct s.id, (select auth.uid()) from public.students s where s.id = any (p_students)
  on conflict (student_id) where revoked_at is null do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- Absensi
-- ---------------------------------------------------------------------
create function public.open_attendance_session(
  p_class uuid, p_subject uuid, p_date date, p_name text,
  p_late_after time default null, p_require_confirmation boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_class public.classes; v_sem uuid; v_tz text;
begin
  select * into v_class from public.classes where id = p_class;
  select id into v_sem from public.semesters
   where academic_year_id = v_class.academic_year_id and p_date between start_date and end_date;
  if v_class.id is null or not private.can_take_attendance(p_class, p_subject, v_sem) then
    raise exception 'Anda tidak ditugaskan untuk absensi kelas atau mata pelajaran ini.' using errcode = '42501';
  end if;
  if v_sem is null then
    raise exception 'Tanggal berada di luar semester pada tahun ajaran kelas ini.' using errcode = '22023';
  end if;
  if not v_class.is_active then raise exception 'Kelas ini sudah dinonaktifkan.' using errcode = '22023'; end if;
  if p_date > private.today() then raise exception 'Tanggal absensi tidak boleh di masa depan.' using errcode = '22023'; end if;
  select timezone into v_tz from public.schools limit 1;
  insert into public.attendance_sessions
    (class_id, subject_id, semester_id, academic_year_id, session_date, name, late_after, require_confirmation, opened_by)
  values (p_class, p_subject, v_sem, v_class.academic_year_id, p_date, trim(p_name),
          (p_date + p_late_after) at time zone v_tz, p_require_confirmation, (select auth.uid()))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Sesi dengan nama, kelas, dan tanggal yang sama sudah ada. Buka dari daftar sesi.' using errcode = '23505';
end $$;

-- Ambil sesi yang boleh dikelola pemanggil. Kunci baris mencegah scan
-- masuk bersamaan dengan penutupan sesi.
create function private.lock_session(p_session uuid) returns public.attendance_sessions
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions;
begin
  select * into s from public.attendance_sessions where id = p_session for share;
  if not found or not private.can_take_attendance(s.class_id, s.subject_id, s.semester_id) then
    raise exception 'Sesi tidak ditemukan atau bukan tanggung jawab Anda.' using errcode = '42501';
  end if;
  return s;
end $$;

-- Validasi token sepenuhnya di database. Hasil yang wajar (duplikat, kelas lain)
-- dikembalikan sebagai kode, bukan error.
create function public.scan_attendance(p_session uuid, p_token text, p_confirmed boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.attendance_sessions; st public.students; rec public.attendance_records;
  v_token text := substring(trim(p_token) from '^SG1:([0-9a-f]{40})$');
  v_status public.attendance_status; v_student jsonb;
begin
  s := private.lock_session(p_session);
  if s.status <> 'dibuka' then return jsonb_build_object('code', 'sesi_ditutup'); end if;
  if s.session_date <> private.today() then return jsonb_build_object('code', 'bukan_hari_ini'); end if;
  if v_token is null then return jsonb_build_object('code', 'qr_tidak_dikenal'); end if;

  select x.* into st from public.student_qr_tokens t join public.students x on x.id = t.student_id
   where t.token = v_token and t.revoked_at is null;
  if not found then return jsonb_build_object('code', 'qr_tidak_dikenal'); end if;

  -- Identitas siswa kelas lain sengaja tidak dibocorkan.
  if st.status <> 'aktif' or not exists (
    select 1 from public.class_enrollments where student_id = st.id and class_id = s.class_id
  ) then
    return jsonb_build_object('code', 'bukan_kelas_ini');
  end if;

  v_student := jsonb_build_object('id', st.id, 'nis', st.nis, 'full_name', st.full_name);
  select * into rec from public.attendance_records where session_id = s.id and student_id = st.id;
  if found then
    return jsonb_build_object('code', 'sudah_absen', 'student', v_student, 'status', rec.status, 'recorded_at', rec.recorded_at);
  end if;
  if s.require_confirmation and not p_confirmed then
    return jsonb_build_object('code', 'perlu_konfirmasi', 'student', v_student);
  end if;

  v_status := case when s.late_after is not null and now() > s.late_after then 'terlambat' else 'hadir' end;
  insert into public.attendance_records (session_id, student_id, status, method, recorded_by)
  values (s.id, st.id, v_status, 'qr', (select auth.uid()))
  on conflict on constraint attendance_records_unik do nothing
  returning * into rec;
  if rec.id is null then
    select * into rec from public.attendance_records where session_id = s.id and student_id = st.id;
    return jsonb_build_object('code', 'sudah_absen', 'student', v_student, 'status', rec.status, 'recorded_at', rec.recorded_at);
  end if;
  return jsonb_build_object('code', 'berhasil', 'student', v_student, 'status', rec.status, 'recorded_at', rec.recorded_at);
end $$;

create function public.set_attendance(
  p_session uuid, p_student uuid, p_status public.attendance_status, p_note text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; rec public.attendance_records; v_note text := nullif(trim(p_note), '');
begin
  s := private.lock_session(p_session);
  if not exists (select 1 from public.class_enrollments where student_id = p_student and class_id = s.class_id) then
    raise exception 'Siswa tidak terdaftar di kelas ini.' using errcode = '22023';
  end if;
  if s.status = 'ditutup' and v_note is null then
    raise exception 'Sesi sudah ditutup. Isi alasan perubahan terlebih dahulu.' using errcode = '22023';
  end if;
  insert into public.attendance_records (session_id, student_id, status, method, note, recorded_by)
  values (s.id, p_student, p_status, 'manual', v_note, (select auth.uid()))
  on conflict on constraint attendance_records_unik do update
    set status = excluded.status, method = 'manual', note = excluded.note,
        recorded_at = now(), recorded_by = excluded.recorded_by
  returning * into rec;
  return to_jsonb(rec);
end $$;

create function public.close_attendance_session(p_session uuid, p_mark_absent boolean default true)
returns integer language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions; n integer := 0;
begin
  perform 1 from public.attendance_sessions where id = p_session for update;
  s := private.lock_session(p_session);
  if s.status = 'ditutup' then return 0; end if;
  if p_mark_absent then
    insert into public.attendance_records (session_id, student_id, status, method, recorded_by)
    select s.id, e.student_id, 'alpa', 'otomatis', (select auth.uid())
      from public.class_enrollments e join public.students st on st.id = e.student_id
     where e.class_id = s.class_id and st.status = 'aktif'
    on conflict on constraint attendance_records_unik do nothing;
    get diagnostics n = row_count;
  end if;
  update public.attendance_sessions
     set status = 'ditutup', closed_at = now(), closed_by = (select auth.uid()) where id = s.id;
  return n;
end $$;

-- Alpa otomatis dihapus agar siswa yang terlewat bisa dipindai lagi. Riwayatnya tetap ada.
create function public.reopen_attendance_session(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions;
begin
  perform 1 from public.attendance_sessions where id = p_session for update;
  s := private.lock_session(p_session);
  delete from public.attendance_records where session_id = s.id and method = 'otomatis';
  update public.attendance_sessions set status = 'dibuka', closed_at = null, closed_by = null where id = s.id;
end $$;

create function public.delete_attendance_session(p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.attendance_sessions;
begin
  perform 1 from public.attendance_sessions where id = p_session for update;
  s := private.lock_session(p_session);
  if not private.is_admin() and exists (select 1 from public.attendance_records where session_id = s.id) then
    raise exception 'Sesi yang sudah berisi absensi hanya bisa dihapus administrator.' using errcode = '42501';
  end if;
  delete from public.attendance_sessions where id = s.id;
end $$;

-- ---------------------------------------------------------------------
-- Nilai
-- ---------------------------------------------------------------------
create function public.save_grade_components(p_class uuid, p_subject uuid, p_semester uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_year uuid; v_total numeric; v_keep uuid[];
begin
  if not private.can_grade(p_class, p_subject, p_semester) then
    raise exception 'Anda bukan pengampu mata pelajaran ini di kelas tersebut.' using errcode = '42501';
  end if;
  select c.academic_year_id into v_year from public.classes c join public.semesters s on s.academic_year_id = c.academic_year_id
   where c.id = p_class and s.id = p_semester;
  if not found then raise exception 'Semester tidak sesuai dengan tahun ajaran kelas.' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_class::text || p_subject::text || p_semester::text, 0));

  select sum((i ->> 'weight')::numeric(5,2)), array_agg(nullif(i ->> 'id', '')::uuid) filter (where nullif(i ->> 'id', '') is not null)
    into v_total, v_keep from jsonb_array_elements(p_items) i;
  if v_total is distinct from 100 then
    raise exception 'Total bobot harus tepat 100%%. Sekarang %.', coalesce(trim_scale(v_total), 0) || '%' using errcode = '22023';
  end if;
  v_keep := coalesce(v_keep, '{}');
  if exists (select 1 from unnest(v_keep) k where not exists (
       select 1 from public.grade_components g
        where g.id = k and g.class_id = p_class and g.subject_id = p_subject and g.semester_id = p_semester)) then
    raise exception 'Komponen nilai tidak cocok dengan kelas ini. Muat ulang halaman.' using errcode = '22023';
  end if;
  if exists (select 1 from public.grade_components g join public.student_grades n on n.component_id = g.id
              where g.class_id = p_class and g.subject_id = p_subject and g.semester_id = p_semester and g.id <> all (v_keep)) then
    raise exception 'Komponen yang sudah berisi nilai tidak bisa dihapus. Kosongkan nilainya dulu.' using errcode = '23503';
  end if;
  delete from public.grade_components
   where class_id = p_class and subject_id = p_subject and semester_id = p_semester and id <> all (v_keep);

  insert into public.grade_components
    (id, class_id, subject_id, semester_id, academic_year_id, category, name, weight, assessed_on, sort_order)
  select coalesce(nullif(i ->> 'id', '')::uuid, gen_random_uuid()), p_class, p_subject, p_semester, v_year,
         (i ->> 'category')::public.grade_category, trim(i ->> 'name'), (i ->> 'weight')::numeric(5,2),
         coalesce(nullif(i ->> 'assessed_on', '')::date, private.today()), ord::int
    from jsonb_array_elements(p_items) with ordinality as x(i, ord)
  on conflict (id) do update set category = excluded.category, name = excluded.name, weight = excluded.weight,
    assessed_on = excluded.assessed_on, sort_order = excluded.sort_order;
end $$;

-- score null berarti nilai dikosongkan.
create function public.save_student_grades(p_class uuid, p_subject uuid, p_semester uuid, p_items jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; d integer;
begin
  if not private.can_grade(p_class, p_subject, p_semester) then
    raise exception 'Anda bukan pengampu mata pelajaran ini di kelas tersebut.' using errcode = '42501';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as i(component_id uuid, student_id uuid)
    where not exists (select 1 from public.grade_components g where g.id = i.component_id
                        and g.class_id = p_class and g.subject_id = p_subject and g.semester_id = p_semester)
       or not exists (select 1 from public.class_enrollments e where e.student_id = i.student_id and e.class_id = p_class)
  ) then
    raise exception 'Ada siswa atau komponen yang tidak termasuk kelas ini.' using errcode = '22023';
  end if;
  delete from public.student_grades g using jsonb_to_recordset(p_items) as i(component_id uuid, student_id uuid, score numeric)
   where g.component_id = i.component_id and g.student_id = i.student_id and i.score is null;
  get diagnostics d = row_count;
  insert into public.student_grades as g (component_id, student_id, score, graded_by)
  select i.component_id, i.student_id, i.score, (select auth.uid())
    from jsonb_to_recordset(p_items) as i(component_id uuid, student_id uuid, score numeric) where i.score is not null
  on conflict (component_id, student_id) do update set score = excluded.score, graded_by = excluded.graded_by
    where g.score is distinct from excluded.score;
  get diagnostics n = row_count;
  return n + d;
end $$;

create function public.save_grade_settings(p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if not exists (select 1 from jsonb_array_elements(p_items) i where (i ->> 'min_score')::numeric = 0) then
    raise exception 'Harus ada satu predikat dengan batas bawah 0 supaya semua nilai punya predikat.' using errcode = '22023';
  end if;
  delete from public.grade_settings where true;
  insert into public.grade_settings (predicate, min_score, description)
  select trim(i ->> 'predicate'), (i ->> 'min_score')::numeric, coalesce(trim(i ->> 'description'), '')
    from jsonb_array_elements(p_items) i;
exception when unique_violation then
  raise exception 'Nama predikat dan batas nilainya tidak boleh sama.' using errcode = '23505';
end $$;

-- Nilai akhir = jumlah (nilai x bobot). Hanya terisi kalau semua komponen sudah dinilai.
-- provisional_score = rata-rata berbobot dari komponen yang sudah ada.
create view public.final_grades with (security_invoker = true) as
select g.class_id, g.subject_id, g.semester_id, e.student_id,
       count(*)::int as component_count,
       count(n.score)::int as graded_count,
       case when count(*) = count(n.score) then round(sum(n.score * g.weight) / 100, 2) end as final_score,
       round(sum(n.score * g.weight) / nullif(sum(g.weight) filter (where n.score is not null), 0), 2) as provisional_score
  from public.grade_components g
  join public.class_enrollments e on e.class_id = g.class_id
  left join public.student_grades n on n.component_id = g.id and n.student_id = e.student_id
 group by g.class_id, g.subject_id, g.semester_id, e.student_id;

-- ---------------------------------------------------------------------
-- Laporan kehadiran serbaguna. RLS berlaku (security invoker).
-- p_group: siswa | hari | minggu | bulan | semester | kelas
-- ---------------------------------------------------------------------
create function public.attendance_report(
  p_group text, p_year uuid default null, p_semester uuid default null,
  p_from date default null, p_to date default null, p_grade uuid default null,
  p_class uuid default null, p_subject uuid default null, p_student uuid default null,
  p_session_name text default null
) returns jsonb language sql stable security invoker set search_path = '' as $$
  with base as (
    select r.student_id, r.status, s.session_date, s.class_id, s.semester_id
      from public.attendance_records r
      join public.attendance_sessions s on s.id = r.session_id
      join public.classes c on c.id = s.class_id
     where (p_year     is null or s.academic_year_id = p_year)
       and (p_semester is null or s.semester_id = p_semester)
       and (p_from     is null or s.session_date >= p_from)
       and (p_to       is null or s.session_date <= p_to)
       and (p_grade    is null or c.grade_id = p_grade)
       and (p_class    is null or s.class_id = p_class)
       and (p_subject  is null or s.subject_id = p_subject)
       and (p_student  is null or r.student_id = p_student)
       and (p_session_name is null or s.name = p_session_name)
  ), keyed as (
    select case p_group
             when 'siswa'    then b.student_id::text
             when 'hari'     then b.session_date::text
             when 'minggu'   then date_trunc('week', b.session_date)::date::text
             when 'bulan'    then to_char(b.session_date, 'YYYY-MM')
             when 'semester' then b.semester_id::text
             when 'kelas'    then b.class_id::text
           end as key, b.status
      from base b
  ), agg as (
    select key,
           count(*) filter (where status = 'hadir')     as hadir,
           count(*) filter (where status = 'terlambat') as terlambat,
           count(*) filter (where status = 'izin')      as izin,
           count(*) filter (where status = 'sakit')     as sakit,
           count(*) filter (where status = 'alpa')      as alpa,
           count(*) as total
      from keyed where key is not null group by key
  ), labeled as (
    select a.*,
           case p_group
             when 'siswa'    then (select st.full_name from public.students st where st.id::text = a.key)
             when 'kelas'    then (select c.name from public.classes c where c.id::text = a.key)
             when 'semester' then (select y.name || ' ' || sm.name from public.semesters sm
                                     join public.academic_years y on y.id = sm.academic_year_id where sm.id::text = a.key)
             else a.key
           end as label,
           case when p_group = 'siswa' then (select st.nis from public.students st where st.id::text = a.key) end as nis,
           round(100.0 * (a.hadir + case when (select late_counts_present from public.schools limit 1) then a.terlambat else 0 end)
                 / a.total, 1) as persentase
      from agg a
  )
  select coalesce(jsonb_agg(to_jsonb(l) order by l.label), '[]') from labeled l;
$$;

-- ---------------------------------------------------------------------
-- Ringkasan dashboard dalam satu panggilan. RLS berlaku.
-- ---------------------------------------------------------------------
create function public.dashboard_summary(
  p_semester uuid, p_grade uuid default null, p_class uuid default null, p_date date default null
) returns jsonb language sql stable security invoker set search_path = '' as $$
  with params as (
    select coalesce(p_date, private.today()) as d,
           (select academic_year_id from public.semesters where id = p_semester) as y
  ), cls as (
    select c.id, c.name, c.grade_id from public.classes c, params
     where c.academic_year_id = params.y and c.is_active
       and (p_grade is null or c.grade_id = p_grade) and (p_class is null or c.id = p_class)
  ), stu as (
    select distinct e.student_id from public.class_enrollments e
      join cls on cls.id = e.class_id join public.students s on s.id = e.student_id and s.status = 'aktif'
  ), today as (
    -- Satu siswa dihitung sekali per hari: cukup hadir di salah satu sesi.
    select distinct on (r.student_id) r.student_id, r.status
      from public.attendance_records r
      join public.attendance_sessions s on s.id = r.session_id
      join cls on cls.id = s.class_id, params
     where s.session_date = params.d
     order by r.student_id, r.status
  ), fg as (
    select f.* from public.final_grades f join cls on cls.id = f.class_id where f.semester_id = p_semester
  )
  select jsonb_build_object(
    'date', (select d from params),
    'students', (select count(*) from stu),
    'teachers', private.teacher_count(),
    'classes',  (select count(*) from cls),
    'subjects', case when private.is_admin() and p_class is null and p_grade is null
      then (select count(*) from public.subjects where is_active)
      else (select count(distinct a.subject_id) from public.teacher_assignments a join cls on cls.id = a.class_id
             where a.semester_id = p_semester) end,
    'today', (select jsonb_build_object(
        'hadir', count(*) filter (where status = 'hadir'), 'terlambat', count(*) filter (where status = 'terlambat'),
        'izin', count(*) filter (where status = 'izin'), 'sakit', count(*) filter (where status = 'sakit'),
        'alpa', count(*) filter (where status = 'alpa')) from today),
    'open_sessions', (select count(*) from public.attendance_sessions s join cls on cls.id = s.class_id where s.status = 'dibuka'),
    'without_qr', case when private.is_admin() then (select count(*) from stu where not exists (
        select 1 from public.student_qr_tokens t where t.student_id = stu.student_id and t.revoked_at is null)) else 0 end,
    'without_class', case when private.is_admin() then (select count(*) from public.students s where s.status = 'aktif' and not exists (
        select 1 from public.class_enrollments e, params where e.student_id = s.id and e.academic_year_id = params.y)) else 0 end,
    'pending_accounts', (select count(*) from public.profiles where status = 'menunggu' and private.is_admin()),
    'grade_average', (select round(avg(provisional_score), 1) from fg),
    'grade_complete', (select count(*) from fg where final_score is not null),
    'grade_expected', (select count(*) from fg),
    'below_passing', (select count(*) from fg where provisional_score < (select passing_grade from public.schools limit 1)),
    'grade_trend', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'average', a, 'count', n) order by m), '[]') from (
        select to_char(g.assessed_on, 'YYYY-MM') m, round(avg(n.score), 1) a, count(*) n
          from public.grade_components g join cls on cls.id = g.class_id join public.student_grades n on n.component_id = g.id
         where g.semester_id = p_semester group by 1) t),
    'recent', (select coalesce(jsonb_agg(x order by x.recorded_at desc), '[]') from (
        select r.id, r.recorded_at, r.status, st.full_name, cls.name as class_name, s.name as session_name
          from public.attendance_records r join public.attendance_sessions s on s.id = r.session_id
          join cls on cls.id = s.class_id join public.students st on st.id = r.student_id
         where r.method <> 'otomatis' and s.semester_id = p_semester order by r.recorded_at desc limit 8) x)
  );
$$;

-- ---------------------------------------------------------------------
-- Pencarian global
-- ---------------------------------------------------------------------
create function public.global_search(p_query text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' as t)
  select case when length(trim(p_query)) < 2 then '[]'::jsonb else coalesce((select jsonb_agg(x) from (
    (select 'siswa' as type, s.id, s.full_name as title, 'NIS ' || s.nis as subtitle
       from public.students s, q where s.full_name ilike q.t or s.nis ilike q.t or s.nisn ilike q.t order by s.full_name limit 8)
    union all
    (select 'kelas', c.id, c.name, y.name from public.classes c join public.academic_years y on y.id = c.academic_year_id, q
      where c.name ilike q.t order by y.start_date desc, c.name limit 5)
    union all
    (select 'mapel', s.id, s.name, s.code from public.subjects s, q where s.name ilike q.t or s.code ilike q.t order by s.name limit 5)
  ) x), '[]') end;
$$;

-- ---------------------------------------------------------------------
-- Hak eksekusi: hanya pengguna yang sudah login
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
revoke execute on function private.write_student(jsonb), private.enroll(uuid, uuid), private.lock_session(uuid) from public, anon, authenticated;
grant select on public.final_grades to authenticated;
grant execute on function
  public.teacher_directory(), public.manage_account(uuid, public.app_role, public.account_status),
  public.invite_account(text, public.app_role), public.save_academic_year(uuid, text, date, date, date),
  public.activate_semester(uuid), public.save_student(jsonb), public.import_students(jsonb),
  public.enroll_students(uuid, uuid[]), public.generate_qr_tokens(uuid[], boolean),
  public.open_attendance_session(uuid, uuid, date, text, time, boolean), public.scan_attendance(uuid, text, boolean),
  public.set_attendance(uuid, uuid, public.attendance_status, text), public.close_attendance_session(uuid, boolean),
  public.reopen_attendance_session(uuid), public.delete_attendance_session(uuid),
  public.save_grade_components(uuid, uuid, uuid, jsonb), public.save_student_grades(uuid, uuid, uuid, jsonb),
  public.save_grade_settings(jsonb),
  public.attendance_report(text, uuid, uuid, date, date, uuid, uuid, uuid, uuid, text),
  public.dashboard_summary(uuid, uuid, uuid, date), public.global_search(text)
to authenticated;

-- ---------------------------------------------------------------------
-- Realtime: layar guru lain ikut diperbarui. RLS tetap menyaring penerimanya.
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.attendance_records, public.attendance_sessions, public.notifications;
  end if;
end $$;
