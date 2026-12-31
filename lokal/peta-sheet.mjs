/** Hubungan antara tabel database dan sheet Excel. Urutan daftar = urutan mengisi database (induk dulu). */
const th = "(select name from public.academic_years where id = %.academic_year_id)";
/** Teks yang mudah dibaca untuk satu baris, dipakai sebagai kolom keterangan di sheet lain. % = alias. */
export const LABEL = {
  "auth.users": "%.email", profiles: "%.email", academic_years: "%.name", education_levels: "%.name", subjects: "%.code",
  semesters: `${th} || ' ' || %.name`,
  grades: "(select name from public.education_levels where id = %.education_level_id) || ' ' || %.name",
  classes: `%.name || ' (' || ${th} || ')'`,
  students: "%.nis || ' - ' || %.full_name",
  attendance_sessions: "%.session_date || ' ' || (select name from public.classes where id = %.class_id) || ' ' || coalesce((select code from public.subjects where id = %.subject_id) || ' ', '') || %.name",
  grade_components: `(select code from public.subjects where id = %.subject_id) || ' ' || (select name from public.classes where id = %.class_id) || ' (' || (select y.name || ' ' || s.name from public.semesters s join public.academic_years y on y.id = s.academic_year_id where s.id = %.semester_id) || ') ' || %.name`,
};

export const TABEL = [
  ["auth.users", "Akun Login"], ["profiles", "Guru dan Pengguna"], ["schools", "Sekolah"], ["account_invitations", "Undangan Akun"],
  ["academic_years", "Tahun Ajaran"], ["semesters", "Semester"], ["education_levels", "Jenjang"], ["grades", "Tingkatan"], ["classes", "Kelas"],
  ["students", "Siswa"], ["class_enrollments", "Penempatan Kelas"], ["student_qr_tokens", "Kartu QR"], ["subjects", "Mata Pelajaran"],
  ["teacher_assignments", "Tugas Mengajar"], ["attendance_sessions", "Sesi Absensi"], ["attendance_records", "Kehadiran"],
  ["attendance_status_history", "Riwayat Kehadiran"], ["grade_components", "Komponen Nilai"], ["student_grades", "Nilai"],
  ["grade_settings", "Predikat"], ["notifications", "Notifikasi"], ["audit_logs", "Riwayat Aktivitas"],
].map(([tabel, sheet]) => ({ tabel, sheet }));

/** Urutan sheet yang dilihat pengguna. */
export const URUTAN = ["Siswa", "Penempatan Kelas", "Kelas", "Kehadiran", "Sesi Absensi", "Nilai", "Komponen Nilai", "Mata Pelajaran", "Guru dan Pengguna", "Tugas Mengajar",
  "Sekolah", "Tahun Ajaran", "Semester", "Jenjang", "Tingkatan", "Predikat", "Kartu QR", "Akun Login", "Undangan Akun", "Riwayat Kehadiran", "Notifikasi", "Riwayat Aktivitas"];

export const JUDUL = {
  id: "ID", name: "Nama", npsn: "NPSN", address: "Alamat", phone: "Telepon", email: "Email", website: "Situs Web", principal_name: "Kepala Sekolah", principal_nip: "NIP Kepala Sekolah",
  timezone: "Zona Waktu", passing_grade: "KKM", late_counts_present: "Terlambat Dihitung Hadir", singleton: "Baris Tunggal", full_name: "Nama Lengkap", avatar_url: "Foto", nip: "NIP", role: "Peran", status: "Status",
  invited_by: "Diundang Oleh", accepted_at: "Diterima Pada", start_date: "Tanggal Mulai", end_date: "Tanggal Selesai", is_active: "Aktif", academic_year_id: "Tahun Ajaran", term: "Semester Ke",
  sort_order: "Urutan", education_level_id: "Jenjang", grade_id: "Tingkatan", homeroom_teacher_id: "Wali Kelas", nis: "NIS", nisn: "NISN", gender: "Jenis Kelamin", birth_place: "Tempat Lahir", birth_date: "Tanggal Lahir",
  student_id: "Siswa", class_id: "Kelas", token: "Kode QR", created_by: "Dibuat Oleh", revoked_at: "Dicabut Pada", code: "Kode", teacher_id: "Guru", subject_id: "Mata Pelajaran", semester_id: "Semester",
  session_date: "Tanggal", late_after: "Terlambat Setelah", require_confirmation: "Periksa Wajah", opened_by: "Dibuka Oleh", closed_by: "Ditutup Oleh", closed_at: "Ditutup Pada", session_id: "Sesi", method: "Cara",
  recorded_at: "Waktu Dicatat", recorded_by: "Dicatat Oleh", note: "Catatan", old_status: "Status Lama", new_status: "Status Baru", changed_by: "Diubah Oleh", category: "Kategori", weight: "Bobot", assessed_on: "Tanggal Penilaian",
  component_id: "Komponen", score: "Nilai", graded_by: "Dinilai Oleh", predicate: "Predikat", min_score: "Nilai Minimal", description: "Keterangan", user_id: "Pengguna", title: "Judul", body: "Isi", link: "Tautan", read_at: "Dibaca Pada",
  actor_id: "Pelaku", action: "Tindakan", entity: "Data", entity_id: "ID Data", label: "Label", changes: "Perubahan", created_at: "Dibuat Pada", updated_at: "Diubah Pada",
  encrypted_password: "Kata Sandi (tersandi)", raw_user_meta_data: "Data Tambahan", email_confirmed_at: "Email Disahkan",
};

export const PANDUAN = [
  ["Database MTeacher"],
  ["File ini adalah database aplikasi MTeacher di komputer ini. Setiap perubahan di aplikasi otomatis tersimpan ke sini."],
  ["MENGEDIT LANGSUNG DI EXCEL: boleh. Simpan (Ctrl+S), lalu tutup Excel. Di Mac: Command+S, lalu Command+Q. Aplikasi membaca perubahannya dalam beberapa detik. Muat ulang halaman aplikasi untuk melihatnya."],
  ["Menambah baris: isi kolom berjudul biru. Kolom ID yang tersembunyi biarkan kosong, nanti diisi otomatis."],
  ["Kolom berjudul abu-abu adalah keterangan. Pada baris BARU, isi dengan teks yang sama persis dengan data induknya (misalnya Kelas: X-A (2026/2027)). Pada baris LAMA, mengubahnya tidak berpengaruh."],
  ["Tanggal ditulis tahun-bulan-tanggal, misalnya 2010-08-17. Bentuk 17/08/2010 juga dibaca."],
  ["Jangan mengubah nama sheet atau judul kolom, dan jangan menghapus sheet."],
  ["Kalau ada isian yang tidak sah, perubahan dari Excel itu tidak dipakai. Alasannya muncul di Notifikasi administrator, dan salinan file Anda disimpan di folder cadangan."],
  ["LUPA KATA SANDI: di sheet Akun Login, kosongkan kolom Kata Sandi pada akun itu, simpan, lalu buka aplikasi dan pilih Daftar dengan email yang sama."],
  ["File ini berisi data pribadi siswa. Jangan dibagikan atau diunggah ke tempat umum."],
];
