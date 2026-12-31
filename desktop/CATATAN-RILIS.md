MTeacher membantu guru mencatat absensi dengan kartu QR, mengolah nilai, dan membuat laporan. Aplikasi ini jalan tanpa internet, dan datanya tersimpan otomatis di file Excel di komputer Anda.

## Yang baru di 1.0.1

- Teks halaman login diperbarui.
- Akhdanqoshid tercantum sebagai pembuat di aplikasi, installer, dan halaman login.
- Berkas unduhan punya bukti asal digital dari GitHub.
- Di Mac, ikon hitam "exec" tidak lagi muncul di Dock, dan petunjuk pencarian menampilkan ⌘ K.

Sudah memakai 1.0.0? Tutup MTeacher, lalu pasang versi ini seperti biasa. Data Anda tidak berubah.

## Windows 10 atau 11 (64-bit)

1. Unduh **MTeacher-Windows.exe**, lalu klik dua kali.
2. Kalau muncul "Windows protected your PC", klik **More info**, lalu **Run anyway**.
3. MTeacher terpasang dan terbuka sendiri. Berikutnya, buka dari ikon di Desktop.

## Mac chip Apple (M1 ke atas, macOS 13 atau lebih baru)

1. Unduh dan buka **MTeacher-Mac.dmg**, lalu seret **MTeacher** ke folder **Applications**.
2. Buka MTeacher dari Applications. macOS akan menolak saat pertama kali. Klik **Selesai (Done)**, jangan dipindahkan ke Tong Sampah.
3. Buka **Pengaturan Sistem > Privasi & Keamanan**, gulir ke bagian Keamanan, lalu klik **Tetap Buka (Open Anyway)**.

Peringatan itu muncul karena aplikasinya belum bertanda tangan penerbit berbayar. Lanjutkan hanya kalau berkasnya diunduh dari halaman ini.

## Setelah terbuka

- Pilih **Daftar** untuk membuat akun pertama. Akun ini menjadi administrator.
- **Sudah punya data dari versi ZIP?** Tutup dulu versi itu, lalu buka menu **MTeacher > Pakai data dari versi lama** dan pilih foldernya. Folder aslinya tidak diubah.
- **Memakai kamera HP?** Buka menu akun, pilih **Buka di HP**, lalu **Izinkan akses dari HP**. HP dan laptop harus di Wi-Fi yang sama.
- **Mencari file Excel-nya?** Buka menu **MTeacher > Buka folder data**.

## Pembuat dan keaslian

MTeacher dibuat oleh **Akhdanqoshid**. GitHub mencatat bukti digital bahwa berkas di halaman ini dibangun dari repo ini. Untuk memeriksanya dengan GitHub CLI:

```
gh attestation verify MTeacher-Windows.exe --repo akhdanqoshid20-boop/Sistem-Informasi-manajemen-Guru
```

## Yang perlu diketahui

- Diuji otomatis di Windows dan macOS, termasuk pemasangannya. Microsoft Excel, HP asli, dan printer belum dicoba.
- File Excel datanya tidak terkunci, jadi pasang kata sandi di laptop dan buat salinannya secara berkala.
