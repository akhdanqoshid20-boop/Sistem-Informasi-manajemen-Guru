# MTeacher

Sistem Informasi Manajemen Guru: absensi siswa dengan kartu QR, data siswa dan kelas, pengolahan nilai, rekap, dan laporan. Jalan di Windows dan Mac chip Apple (M1 ke atas) tanpa internet, dan datanya tersimpan otomatis di file Excel.

## Menjalankan

Pakai paket ZIP (`mteacher-komputer.zip`). Node.js sudah ada di dalamnya, jadi tidak ada yang perlu dipasang.

1. Klik kanan ZIP-nya, pilih **Extract All**, lalu simpan di folder tetap.
2. Klik dua kali **Jalankan MTeacher.bat**. Browser terbuka sendiri.
3. Buat akun pertama. Akun ini menjadi administrator.

**Di Mac** (`mteacher-mac.zip`): klik dua kali ZIP-nya, lalu jalankan **Jalankan MTeacher.command**. Saat pertama kali dibuka, macOS meminta persetujuan di Privasi & Keamanan. Langkahnya ada di [panduan Mac](lokal/BACA-DULU-MAC.txt).

Untuk memakai HP juga, jalankan **Jalankan MTeacher + HP** (.bat di Windows, .command di Mac) dan ikuti halaman "Buka di HP".

Datanya ada di `Data MTeacher/Database MTeacher.xlsx`. File itu berisi data pribadi siswa, jadi jangan diunggah ke GitHub.

ZIP tidak disimpan di repo ini karena ukurannya besar. Untuk membuatnya sendiri, butuh [Node.js](https://nodejs.org) 22.2 atau lebih baru dan internet:

```bash
npm install
npm run paket     # hasilnya di paket-lokal/MTeacher (Windows) dan paket-lokal/macos/MTeacher (Mac)
```

## Yang bisa dilakukan

- **Database Excel** yang bisa dibuka dan diedit langsung. Aplikasi membaca perubahannya sendiri, dan isian yang salah ditolak dengan penjelasan.
- **Login** dengan email dan kata sandi. Akun guru baru menunggu persetujuan administrator, kecuali emailnya sudah didaftarkan.
- **Dashboard** kehadiran dan nilai, dengan filter tahun ajaran, semester, tingkatan, kelas, dan tanggal.
- **Data siswa**: tambah, edit, hapus, cari, impor dan ekspor Excel atau CSV, serta cetak kartu QR massal.
- **Absensi QR** lewat webcam atau kamera HP. HP membuka aplikasi lewat Chrome di Wi-Fi yang sama, selama laptop menyala. Pemindaian ganda ditolak, dan siswa yang belum tercatat menjadi Alpa saat sesi ditutup.
- **Nilai** dengan komponen dan bobot yang bisa diatur (total wajib 100%), nilai akhir otomatis, KKM, predikat, dan peringkat.
- **Rekap dan laporan** ke Excel dan PDF.
- **Hak akses guru** sesuai kelas dan mata pelajaran yang ditugaskan.
- **Cadangan otomatis** setiap hari aplikasi dipakai, 30 salinan terakhir.

## Panduan

| Panduan | Isinya |
| --- | --- |
| Baca dulu: [Windows](lokal/BACA-DULU.txt), [Mac](lokal/BACA-DULU-MAC.txt) | Menjalankan, letak data, cadangan, dan pindah komputer |
| [Mulai memakai](docs/pemakaian.md) | Urutan mengisi data sampai absensi dan nilai berjalan |
| [Cara kerja dan batasnya](docs/cara-kerja.md) | Hubungan aplikasi dengan file Excel |
| [Keamanan](docs/keamanan.md) | Cara akses dibatasi, dan apa yang tidak dijamin QR |
| [Pengujian](docs/pengujian.md) | Tes otomatis dan daftar periksa di laptop |

## Untuk pengembang

Jalankan `npm run lokal` di satu terminal dan `npm run dev` di terminal lain, lalu buka http://127.0.0.1:3210.

```
app/            halaman dan aksi server
components/     ui, shared, layout, charts
hooks/          kamera pemindai, filter, aksi formulir
services/       pembacaan data
lib/            sesi, klien data, pesan error
utils/          perhitungan nilai, kehadiran, impor, ekspor
types/          tipe database
lokal/          layanan data, login, sinkronisasi Excel, dan skema SQL
scripts/        pembuat paket Windows dan Mac
tests/          unit, lokal (Excel), integration, e2e
```

Dibuat dengan Next.js, TypeScript, Tailwind CSS, Recharts, html5-qrcode, dan PGlite (PostgreSQL di memori).
