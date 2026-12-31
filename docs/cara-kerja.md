# Cara kerja dan batasnya

MTeacher jalan di satu komputer Windows atau Mac chip Apple tanpa internet. Datanya disimpan otomatis di `Data MTeacher/Database MTeacher.xlsx`.

## Cara memakai

Aplikasi terpasang (`desktop/utama.mjs`) menjalankan `lokal/mulai.mjs` di belakang layar, lalu menampilkannya di jendela sendiri. Datanya di `MTeacher/Data MTeacher` di folder pengguna, supaya tidak ikut terunggah OneDrive atau iCloud dan tidak hilang saat aplikasi diperbarui.

Versi ZIP: ekstrak, lalu klik dua kali `Jalankan MTeacher.bat`. Node.js sudah ada di dalam paket. Panduan pengguna ada di [BACA-DULU.txt](../lokal/BACA-DULU.txt), dan aturan mengedit di Excel ada di sheet pertama file datanya.

## Cara kerja

- `lokal/layanan.mjs` menyediakan data, login, dan siaran langsung untuk halaman aplikasi. Bentuknya mengikuti Supabase karena halamannya memakai pustaka `supabase-js`, tetapi tidak ada yang dikirim ke internet.
- File di `lokal/database` dijalankan di PostgreSQL dalam memori ([PGlite](https://pglite.dev)). Isinya dimuat dari Excel saat mulai, dan ditulis balik sekitar satu detik setelah ada perubahan.
- Kalau Excel sedang membuka file itu, perubahan diamankan di file `(menunggu Excel ditutup)`, lalu digabung setelah Excel ditutup.
- macOS tidak mengunci file yang dibuka. Jadi di Mac, file utama tidak disentuh selama Excel masih berjalan, sampai pengguna keluar dari Excel dengan Command+Q.
- Suntingan dari Excel dibaca otomatis. Isian yang tidak sah ditolak seluruhnya, admin diberi notifikasi, dan salinannya masuk folder `cadangan`.
- Kalau sheet yang sama berubah di aplikasi dan di Excel sekaligus, data aplikasi yang dipakai.

## Membuka dari HP

`Jalankan MTeacher + HP.bat` membuka satu pintu tambahan di `https://<alamat laptop>:3443` (`lokal/hp.mjs`). Harus HTTPS karena Chrome hanya mengizinkan kamera di alamat terenkripsi. Sertifikatnya dibuat laptop itu sendiri, jadi Chrome menampilkan peringatan sampai pengguna menyetujuinya.

Tanpa file itu, aplikasi hanya bisa dibuka dari laptop.

## Batasnya

- HP hanya bisa membuka aplikasi selama laptop menyala dan keduanya di jaringan yang sama.
- Memori yang dipakai sekitar 0,5 GB. Pada uji 54.000 catatan kehadiran (300 siswa, 180 hari), memorinya sekitar 1,2 GB, waktu buka 13 detik, dan aplikasi tersendat sekitar 1,4 detik saat menyimpan. Data sebesar itu kurang cocok untuk laptop dengan memori pas-pasan.
- Perubahan dalam satu sampai beberapa detik terakhir bisa hilang kalau listrik mati mendadak.
- Isi file Excel tidak terenkripsi. Siapa pun yang bisa membuka filenya bisa membaca datanya.
