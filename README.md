# SIM GURU

Sistem Informasi Manajemen Guru: absensi siswa dengan kartu QR, data siswa dan kelas, pengolahan nilai, rekap, dan laporan. Semuanya memakai data asli di database, tanpa data contoh.

Baru pertama kali memasang? Ikuti [panduan pemasangan](docs/pemasangan.md) dari atas ke bawah. Anda tidak perlu menulis kode.

Mau tanpa internet? Ada [versi komputer](docs/versi-komputer.md): jalan di satu laptop Windows, dan datanya tersimpan otomatis di file Excel.

## Yang bisa dilakukan

- **Login Google** dengan persetujuan administrator. Akun baru tidak pernah otomatis mendapat akses, apalagi menjadi admin.
- **Dashboard** kehadiran dan nilai, dengan filter tahun ajaran, semester, tingkatan, kelas, dan tanggal.
- **Data siswa**: tambah, edit, hapus, cari, impor dan ekspor Excel atau CSV, serta cetak kartu QR massal.
- **Absensi QR** lewat kamera ponsel atau laptop. Hasil tampil langsung di perangkat lain, pemindaian ganda ditolak, dan siswa yang belum tercatat menjadi Alpa saat sesi ditutup.
- **Nilai** dengan komponen dan bobot yang bisa diatur (total wajib 100%), nilai akhir otomatis, KKM, predikat, dan peringkat.
- **Rekap dan laporan** ke Excel dan PDF.
- **Hak akses guru** sesuai kelas dan mata pelajaran yang ditugaskan, ditegakkan di database.
- Pencarian global, notifikasi, log aktivitas, profil sekolah, dan tahun ajaran.

## Panduan

| Panduan | Isinya |
| --- | --- |
| [Pemasangan](docs/pemasangan.md) | Supabase, Google OAuth, GitHub, Vercel, admin pertama |
| [Domain dan hosting sendiri](docs/hosting-domain.md) | Paket ZIP untuk cPanel atau VPS yang mendukung Node.js |
| [Versi komputer](docs/versi-komputer.md) | Jalan lokal di Windows dengan Excel sebagai database |
| [Mulai memakai](docs/pemakaian.md) | Urutan mengisi data sampai absensi dan nilai berjalan |
| [Cadangan dan pemulihan](docs/backup-restore.md) | Menyimpan salinan data dan memulihkannya |
| [Batas paket gratis](docs/batas-gratis.md) | Kuota Supabase dan Vercel, dan kapan perlu membayar |
| [Pengujian](docs/pengujian.md) | Tes otomatis dan daftar periksa setelah online |
| [Keamanan](docs/keamanan.md) | Cara akses dibatasi, dan apa yang tidak dijamin QR |

## Menjalankan di komputer sendiri

Butuh [Node.js](https://nodejs.org) 22 atau lebih baru.

```bash
npm install
cp .env.example .env.local   # lalu isi dua nilainya
npm run dev                  # buka http://localhost:3000
```

Di Windows Command Prompt, ganti `cp` dengan `copy`.

## Teknologi

Next.js (App Router), TypeScript, Tailwind CSS, komponen bergaya shadcn/ui, Lucide, Recharts, Supabase (PostgreSQL, Auth, Row Level Security, Realtime), dan html5-qrcode.

## Susunan folder

```
app/            halaman dan aksi server
  (app)/        halaman yang wajib login
  auth/         penukaran kode login Google dan logout
components/     ui, shared, layout, charts
hooks/          kamera pemindai, filter, aksi formulir
services/       pembacaan data dari Supabase
lib/            sesi, klien Supabase, pesan error
utils/          perhitungan nilai, kehadiran, impor, ekspor
types/          tipe database (hasil generate)
supabase/       konfigurasi dan migration SQL
lokal/          versi komputer: layanan data dan sinkronisasi Excel
scripts/        cadangan, pemulihan, dan pembuatan paket
tests/          unit, integration, e2e
```

## Perintah

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan untuk pengembangan |
| `npm run build` | Membuat versi produksi |
| `npm run lint` dan `npm run typecheck` | Memeriksa kode |
| `npm test` | Tes perhitungan |
| `npm run test:db` dan `npm run test:e2e` | Tes keamanan database dan alur lengkap |
| `npm run paket` | Membuat paket siap unggah untuk hosting Node.js |
| `npm run paket:lokal` | Membuat paket versi komputer untuk Windows |
| `npm run cadangkan` dan `npm run pulihkan` | Cadangan dan pemulihan data |
