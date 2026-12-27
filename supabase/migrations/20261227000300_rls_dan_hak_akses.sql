-- =====================================================================
-- SIM GURU 03: Row Level Security dan GRANT
-- Dua lapis: GRANT menentukan operasi apa yang mungkin, RLS menentukan baris mana.
-- Operasi yang punya aturan bisnis (absensi, nilai, siswa, akun) tidak diberi
-- hak tulis langsung; semuanya lewat fungsi di migration 04.
-- =====================================================================
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.is_active(), private.is_admin(), private.my_class_ids(), private.my_student_ids(),
  private.my_homeroom_student_ids(), private.my_session_ids(), private.my_component_ids(),
  private.is_homeroom(uuid), private.today(), private.teacher_count()
to authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Referensi: dibaca semua pengguna aktif, ditulis admin.
create policy baca on public.schools          for select to authenticated using ((select private.is_active()));
create policy baca on public.academic_years   for select to authenticated using ((select private.is_active()));
create policy baca on public.semesters        for select to authenticated using ((select private.is_active()));
create policy baca on public.education_levels for select to authenticated using ((select private.is_active()));
create policy baca on public.grades           for select to authenticated using ((select private.is_active()));
create policy baca on public.subjects         for select to authenticated using ((select private.is_active()));
create policy baca on public.grade_settings   for select to authenticated using ((select private.is_active()));

grant update (name, npsn, address, phone, email, website, principal_name, principal_nip,
              timezone, passing_grade, late_counts_present) on public.schools to authenticated;
create policy ubah on public.schools for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant delete on public.academic_years to authenticated;
create policy hapus on public.academic_years for delete to authenticated
  using ((select private.is_admin()) and not is_active);

grant insert, update, delete on public.education_levels, public.grades, public.classes, public.subjects to authenticated;
create policy tambah on public.education_levels for insert to authenticated with check ((select private.is_admin()));
create policy ubah   on public.education_levels for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy hapus  on public.education_levels for delete to authenticated using ((select private.is_admin()));
create policy tambah on public.grades for insert to authenticated with check ((select private.is_admin()));
create policy ubah   on public.grades for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy hapus  on public.grades for delete to authenticated using ((select private.is_admin()));
create policy tambah on public.subjects for insert to authenticated with check ((select private.is_admin()));
create policy ubah   on public.subjects for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy hapus  on public.subjects for delete to authenticated using ((select private.is_admin()));

-- Kelas: guru hanya melihat kelas tanggung jawabnya.
create policy baca on public.classes for select to authenticated
  using ((select private.is_admin()) or id in (select private.my_class_ids()));
create policy tambah on public.classes for insert to authenticated with check ((select private.is_admin()));
create policy ubah   on public.classes for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy hapus  on public.classes for delete to authenticated using ((select private.is_admin()));

-- Profil: diri sendiri atau admin. Kolom role, status, dan email tidak pernah
-- bisa ditulis langsung oleh siapa pun lewat API.
create policy baca on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
grant update (full_name, nip, phone) on public.profiles to authenticated;
create policy ubah on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active()))
  with check (id = (select auth.uid()));

create policy baca on public.account_invitations for select to authenticated using ((select private.is_admin()));
grant delete on public.account_invitations to authenticated;
create policy hapus on public.account_invitations for delete to authenticated using ((select private.is_admin()));

-- Siswa
create policy baca on public.students for select to authenticated
  using ((select private.is_admin()) or id in (select private.my_student_ids()));
grant delete on public.students to authenticated;
create policy hapus on public.students for delete to authenticated using ((select private.is_admin()));

create policy baca on public.class_enrollments for select to authenticated
  using ((select private.is_admin()) or class_id in (select private.my_class_ids()));
grant delete on public.class_enrollments to authenticated;
create policy hapus on public.class_enrollments for delete to authenticated using ((select private.is_admin()));

-- Token QR hanya untuk pencetak kartu: admin dan wali kelas.
create policy baca on public.student_qr_tokens for select to authenticated
  using ((select private.is_admin()) or student_id in (select private.my_homeroom_student_ids()));

-- Penugasan
create policy baca on public.teacher_assignments for select to authenticated
  using ((select private.is_admin()) or class_id in (select private.my_class_ids()));
grant insert, delete on public.teacher_assignments to authenticated;
create policy tambah on public.teacher_assignments for insert to authenticated with check ((select private.is_admin()));
create policy hapus  on public.teacher_assignments for delete to authenticated using ((select private.is_admin()));

-- Absensi: hanya baca. Penulisan lewat fungsi.
create policy baca on public.attendance_sessions for select to authenticated
  using ((select private.is_admin()) or class_id in (select private.my_class_ids()));
create policy baca on public.attendance_records for select to authenticated
  using ((select private.is_admin()) or session_id in (select private.my_session_ids()));
create policy baca on public.attendance_status_history for select to authenticated
  using ((select private.is_admin()) or session_id in (select private.my_session_ids()));

-- Nilai: hanya baca. Penulisan lewat fungsi.
create policy baca on public.grade_components for select to authenticated
  using ((select private.is_admin()) or id in (select private.my_component_ids()));
create policy baca on public.student_grades for select to authenticated
  using ((select private.is_admin()) or component_id in (select private.my_component_ids()));

-- Notifikasi milik sendiri
create policy baca on public.notifications for select to authenticated using (user_id = (select auth.uid()));
grant update (read_at), delete on public.notifications to authenticated;
create policy ubah  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy hapus on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- Audit: admin melihat semua, guru melihat aktivitasnya sendiri. Tidak ada yang bisa mengubah.
create policy baca on public.audit_logs for select to authenticated
  using ((select private.is_admin()) or (actor_id = (select auth.uid()) and (select private.is_active())));
