-- =====================================================================
-- SIM GURU 02: fungsi hak akses, aktivasi akun, notifikasi, jejak audit
-- Semua fungsi SECURITY DEFINER memakai search_path kosong.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Hak akses
-- ---------------------------------------------------------------------
create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'aktif'
  );
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and status = 'aktif' and role = 'administrator'
  );
$$;

-- Kelas yang menjadi tanggung jawab guru: sebagai wali kelas atau pengampu.
create function private.my_class_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.classes c
   where c.homeroom_teacher_id = (select auth.uid()) and private.is_active()
  union
  select a.class_id from public.teacher_assignments a
   where a.teacher_id = (select auth.uid()) and private.is_active();
$$;

create function private.my_student_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct e.student_id from public.class_enrollments e
   where e.class_id in (select private.my_class_ids());
$$;

create function private.my_homeroom_student_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct e.student_id
    from public.class_enrollments e
    join public.classes c on c.id = e.class_id
   where c.homeroom_teacher_id = (select auth.uid()) and private.is_active();
$$;

create function private.my_session_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id from public.attendance_sessions s
   where s.class_id in (select private.my_class_ids());
$$;

create function private.is_homeroom(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and exists (
    select 1 from public.classes
    where id = p_class and homeroom_teacher_id = (select auth.uid())
  );
$$;

-- Boleh mengelola nilai: admin atau pengampu mapel itu di kelas dan semester itu.
create function private.can_grade(p_class uuid, p_subject uuid, p_semester uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (private.is_active() and exists (
    select 1 from public.teacher_assignments
    where teacher_id = (select auth.uid()) and class_id = p_class
      and subject_id = p_subject and semester_id = p_semester
  ));
$$;

-- Komponen nilai yang boleh dibaca: diampu sendiri, atau satu kelas perwaliannya.
create function private.my_component_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select g.id from public.grade_components g
   where private.is_active() and (
     exists (select 1 from public.teacher_assignments a
              where a.teacher_id = (select auth.uid()) and a.class_id = g.class_id
                and a.subject_id = g.subject_id and a.semester_id = g.semester_id)
     or exists (select 1 from public.classes c
                 where c.id = g.class_id and c.homeroom_teacher_id = (select auth.uid()))
   );
$$;

-- Boleh mengelola absensi: admin, wali kelas, atau pengampu pada semester itu.
-- Sesi mapel hanya untuk pengampu mapel tersebut.
create function private.can_take_attendance(p_class uuid, p_subject uuid, p_semester uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.is_homeroom(p_class) or (private.is_active() and exists (
    select 1 from public.teacher_assignments
    where teacher_id = (select auth.uid()) and class_id = p_class and semester_id = p_semester
      and (p_subject is null or subject_id = p_subject)
  ));
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Hanya administrator yang boleh melakukan tindakan ini.' using errcode = '42501';
  end if;
end $$;

create function private.today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone (select timezone from public.schools limit 1))::date;
$$;

create function private.teacher_count() returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.profiles where role = 'guru' and status = 'aktif' and private.is_active();
$$;

-- ---------------------------------------------------------------------
-- updated_at otomatis
-- ---------------------------------------------------------------------
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Akun: setiap pengguna baru MENUNGGU persetujuan, kecuali emailnya sudah
-- didaftarkan admin dan sudah terverifikasi oleh penyedia login.
-- ---------------------------------------------------------------------
create function private.claim_invitation(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare inv public.account_invitations;
begin
  select * into inv from public.account_invitations where email = lower(trim(p_email));
  if not found then return; end if;
  update public.profiles set role = inv.role, status = 'aktif'
   where id = p_user and status = 'menunggu';
  if found then
    update public.account_invitations set accepted_at = now() where id = inv.id;
  end if;
end $$;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    lower(coalesce(new.email, new.id::text)),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name',
                  split_part(coalesce(new.email, ''), '@', 1)), 150),
    case when new.raw_user_meta_data ->> 'avatar_url' like 'https://%'
         then new.raw_user_meta_data ->> 'avatar_url' end
  );
  if new.email_confirmed_at is not null then
    perform private.claim_invitation(new.id, new.email);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_updated() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    update public.profiles set email = lower(new.email)
     where id = new.id and email is distinct from lower(new.email);
    perform private.claim_invitation(new.id, new.email);
  end if;
  return new;
end $$;

create trigger on_auth_user_updated after update of email, email_confirmed_at on auth.users
  for each row execute function private.handle_user_updated();

-- Dijalankan pemilik database dari SQL Editor untuk menunjuk admin pertama:
--   select private.jadikan_admin('email.anda@gmail.com');
create function private.jadikan_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(trim(p_email));
begin
  insert into public.account_invitations (email, role) values (v_email, 'administrator')
  on conflict (email) do update set role = 'administrator';

  update public.profiles p set role = 'administrator', status = 'aktif'
    from auth.users u
   where u.id = p.id and p.email = v_email and u.email_confirmed_at is not null;
  if found then
    update public.account_invitations set accepted_at = now() where email = v_email;
    return v_email || ' sekarang administrator.';
  end if;
  return v_email || ' akan menjadi administrator saat pertama kali login dengan Google.';
end $$;

-- ---------------------------------------------------------------------
-- Notifikasi
-- ---------------------------------------------------------------------
create function private.notify_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Ditunda sampai akhir transaksi agar akun undangan tidak memicu notifikasi.
    if (select status from public.profiles where id = new.id) = 'menunggu' then
      insert into public.notifications (user_id, title, body, link)
      select id, 'Akun baru menunggu persetujuan', new.full_name || ' (' || new.email || ')', '/pengaturan/akun'
        from public.profiles where role = 'administrator' and status = 'aktif';
    end if;
  elsif new.status = 'aktif' and old.status <> 'aktif' then
    insert into public.notifications (user_id, title, body, link)
    values (new.id, 'Akun Anda sudah aktif', 'Selamat datang di SIM GURU.', '/dashboard');
  end if;
  return null;
end $$;

create constraint trigger notify_profile_insert after insert on public.profiles
  deferrable initially deferred for each row execute function private.notify_profile();
create trigger notify_profile_update after update of status on public.profiles
  for each row execute function private.notify_profile();

create function private.notify_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, title, body, link)
  select new.teacher_id, 'Penugasan mengajar baru', s.name || ' di kelas ' || c.name, '/mata-pelajaran'
    from public.subjects s, public.classes c
   where s.id = new.subject_id and c.id = new.class_id;
  return null;
end $$;
create trigger notify_assignment after insert on public.teacher_assignments
  for each row execute function private.notify_assignment();

create function private.notify_homeroom() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.homeroom_teacher_id is not null
     and (tg_op = 'INSERT' or new.homeroom_teacher_id is distinct from old.homeroom_teacher_id) then
    insert into public.notifications (user_id, title, body, link)
    values (new.homeroom_teacher_id, 'Anda ditunjuk sebagai wali kelas', 'Kelas ' || new.name, '/kelas/' || new.id);
  end if;
  return null;
end $$;
create trigger notify_homeroom after insert or update of homeroom_teacher_id on public.classes
  for each row execute function private.notify_homeroom();

-- ---------------------------------------------------------------------
-- Riwayat perubahan status absensi
-- ---------------------------------------------------------------------
create function private.log_attendance() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.attendance_status_history
      (session_id, student_id, old_status, new_status, method, note, changed_by)
    values (new.session_id, new.student_id,
            case when tg_op = 'UPDATE' then old.status end,
            new.status, new.method, new.note, (select auth.uid()));
  end if;
  return null;
end $$;
create trigger log_attendance after insert or update on public.attendance_records
  for each row execute function private.log_attendance();

-- ---------------------------------------------------------------------
-- Jejak audit. Argumen trigger = kolom yang dipakai sebagai label.
-- ---------------------------------------------------------------------
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'updated_at' - 'token' end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'updated_at' - 'token' end;
  diff jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, jsonb_build_array(o -> key, value)) into diff
      from jsonb_each(n) where value is distinct from o -> key;
    if diff is null then return null; end if;
  elsif tg_op = 'DELETE' then
    diff := o;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, label, changes)
  values (
    (select id from public.profiles where id = (select auth.uid())),
    case tg_op when 'INSERT' then 'tambah' when 'UPDATE' then 'ubah' else 'hapus' end,
    tg_table_name,
    (coalesce(n, o) ->> 'id')::uuid,
    coalesce(n, o) ->> tg_argv[0],
    diff
  );
  return null;
end $$;

create trigger audit after insert or update or delete on public.schools             for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.profiles            for each row execute function private.audit('full_name');
create trigger audit after insert or update or delete on public.account_invitations for each row execute function private.audit('email');
create trigger audit after insert or update or delete on public.academic_years      for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.semesters           for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.education_levels    for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.grades              for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.classes             for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.students            for each row execute function private.audit('full_name');
create trigger audit after insert or update or delete on public.subjects            for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.teacher_assignments for each row execute function private.audit('id');
create trigger audit after insert or update or delete on public.attendance_sessions for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.grade_components    for each row execute function private.audit('name');
create trigger audit after insert or update or delete on public.grade_settings      for each row execute function private.audit('predicate');
create trigger audit after insert or update on public.student_qr_tokens             for each row execute function private.audit('student_id');
-- Nilai: hanya perubahan dan penghapusan, supaya kuota database hemat.
create trigger audit after update or delete on public.student_grades                for each row execute function private.audit('student_id');
