# Keamanan

## Siapa boleh apa

| | Administrator | Guru |
| --- | --- | --- |
| Data sekolah, akun, tahun ajaran, kelas, mata pelajaran | Kelola | Hanya melihat yang diperlukan |
| Siswa dan absensi | Semua kelas | Kelas yang ditugaskan atau diwalikan |
| Nilai | Semua | Mata pelajaran dan kelas yang ditugaskan |
| Peran akun | Mengubah akun lain | Tidak bisa, termasuk akunnya sendiri |

Aturannya ditegakkan PostgreSQL lewat Row Level Security, hak akses tabel, dan fungsi yang memeriksa pemanggilnya. Menyembunyikan tombol di layar hanya soal kenyamanan. Orang yang memanggil API langsung tetap ditolak database.

- Akun baru berstatus menunggu sampai disetujui admin. Email tidak diverifikasi karena aplikasi berjalan tanpa internet.
- Pendaftar pertama di komputer itu menjadi admin. Buat akun ini sendiri sebelum laptop dipakai orang lain.
- Layanan data menolak permintaan dari situs lain, dan hanya menerima sambungan dari komputer yang sama kecuali mode HP dinyalakan.
- Dalam mode HP, perangkat lain di Wi-Fi itu bisa membuka halaman login. Akun pertama dan reset kata sandi tetap hanya bisa dilakukan di laptop, dan akun yang didaftarkan dari HP selalu menunggu persetujuan admin.
- Sambungan HP terenkripsi, tetapi sertifikatnya tidak dijamin pihak lain. Orang di Wi-Fi yang sama bisa mencoba menyamar sebagai laptop Anda, jadi pakai hanya di Wi-Fi tepercaya atau hotspot sendiri.
- Kata sandi disimpan dalam bentuk tersandi. Data lain di file Excel tidak terenkripsi, jadi akses ke laptop sama dengan akses ke semua data.

## Kartu QR

Isi QR hanya kode acak, tanpa nama atau NIS. Kode itu dicocokkan di server, hanya oleh guru yang berhak, pada sesi hari itu yang masih terbuka. QR tidak bisa dipakai untuk melihat atau mengubah data siswa.

**Yang tidak dijamin QR:** kartu membuktikan kartunya ada, bukan orangnya. Kartu bisa difoto atau dititipkan. Karena itu guru yang memindai, bukan siswa, dan tersedia opsi Periksa wajah. Kalau kartu hilang atau tersebar, buat QR baru dari profil siswa.

## Tanggung jawab sekolah

- Kunci laptop dengan kata sandi Windows, dan jangan unggah file Excel datanya ke GitHub atau tempat umum.
- Nonaktifkan akun guru yang pindah pada hari itu juga.
- File ekspor dan cadangan berisi data pribadi anak. Simpan seperlunya dan hapus kalau sudah tidak dipakai.
- Kalau ada kunci atau password yang bocor, ganti di layanan asalnya. Menghapusnya dari Git saja tidak cukup.
