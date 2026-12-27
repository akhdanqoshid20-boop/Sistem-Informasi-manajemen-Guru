# Keamanan

## Siapa boleh apa

| | Administrator | Guru |
| --- | --- | --- |
| Data sekolah, akun, tahun ajaran, kelas, mata pelajaran | Kelola | Hanya melihat yang diperlukan |
| Siswa dan absensi | Semua kelas | Kelas yang ditugaskan atau diwalikan |
| Nilai | Semua | Mata pelajaran dan kelas yang ditugaskan |
| Peran akun | Mengubah akun lain | Tidak bisa, termasuk akunnya sendiri |

Aturannya ditegakkan PostgreSQL lewat Row Level Security, hak akses tabel, dan fungsi yang memeriksa pemanggilnya. Menyembunyikan tombol di layar hanya soal kenyamanan. Orang yang memanggil API langsung tetap ditolak database.

- Akun baru berstatus menunggu sampai disetujui admin, dan emailnya harus sudah terverifikasi.
- Admin pertama hanya bisa diangkat dari SQL Editor Supabase.
- Browser hanya menerima URL proyek dan publishable key. Keduanya memang dirancang untuk publik.

## Kartu QR

Isi QR hanya kode acak, tanpa nama atau NIS. Kode itu dicocokkan di server, hanya oleh guru yang berhak, pada sesi hari itu yang masih terbuka. QR tidak bisa dipakai untuk melihat atau mengubah data siswa.

**Yang tidak dijamin QR:** kartu membuktikan kartunya ada, bukan orangnya. Kartu bisa difoto atau dititipkan. Karena itu guru yang memindai, bukan siswa, dan tersedia opsi Periksa wajah. Kalau kartu hilang atau tersebar, buat QR baru dari profil siswa.

## Tanggung jawab sekolah

- Aktifkan verifikasi dua langkah untuk akun Google admin, Supabase, GitHub, dan Vercel.
- Nonaktifkan akun guru yang pindah pada hari itu juga.
- File ekspor dan cadangan berisi data pribadi anak. Simpan seperlunya dan hapus kalau sudah tidak dipakai.
- Kalau ada kunci atau password yang bocor, ganti di layanan asalnya. Menghapusnya dari Git saja tidak cukup.
