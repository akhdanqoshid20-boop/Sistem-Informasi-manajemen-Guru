# MTeacher

Sistem Informasi Manajemen Guru: absensi siswa dengan kartu QR, data siswa dan kelas, pengolahan nilai, rekap, dan laporan. Jalan di Windows dan Mac chip Apple (M1 ke atas) tanpa internet, dan datanya tersimpan otomatis di file Excel.

## Memasang

Unduh dari [halaman rilis](https://github.com/akhdanqoshid20-boop/Sistem-Informasi-manajemen-Guru/releases/latest):

| Komputer | Berkas | Cara memasang |
| --- | --- | --- |
| Windows 10 atau 11 (64-bit) | `MTeacher-Windows.exe` | Klik dua kali. MTeacher terpasang dan muncul di Desktop. |
| Mac chip Apple (M1 ke atas) | `MTeacher-Mac.dmg` | Buka, lalu seret MTeacher ke folder Applications. |

Aplikasinya belum bertanda tangan penerbit, jadi Windows dan macOS meminta persetujuan saat pertama kali dibuka. Langkahnya ada di [catatan rilis](desktop/CATATAN-RILIS.md).

Akun pertama yang didaftarkan menjadi administrator. Untuk memakai HP juga, buka menu akun, **Buka di HP**, lalu **Izinkan akses dari HP**.

Datanya ada di folder `MTeacher/Data MTeacher` di folder pengguna, dalam file `Database MTeacher.xlsx`. File itu berisi data pribadi siswa, jadi jangan diunggah ke GitHub.

## Membuat sendiri

Butuh [Node.js](https://nodejs.org) 22.12 atau lebih baru dan internet:

```bash
npm install
npm run paket                                    # versi ZIP, sekaligus isi aplikasinya
cd desktop && npm install && npm run buat        # .exe di Windows, .dmg di Mac
```

Versi ZIP dijalankan lewat browser tanpa dipasang. Panduannya: [Windows](lokal/BACA-DULU.txt) dan [Mac](lokal/BACA-DULU-MAC.txt).

Untuk merilis, naikkan `version` di `desktop/package.json`, perbarui catatan rilis, lalu push ke `main`. GitHub Actions menguji di Windows dan Mac, lalu menerbitkannya kalau semuanya lulus.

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
desktop/        jendela aplikasi untuk Windows dan Mac (Electron)
lokal/          layanan data, login, sinkronisasi Excel, dan skema SQL
scripts/        pembuat paket Windows dan Mac
tests/          unit, lokal (Excel), integration, e2e
```

Dibuat oleh **Akhdanqoshid**. © 2026 Akhdanqoshid.

Dibuat dengan Next.js, TypeScript, Tailwind CSS, Recharts, html5-qrcode, jsQR, dan PGlite (PostgreSQL di memori).
