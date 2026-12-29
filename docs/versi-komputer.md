# Versi komputer (database Excel)

SIM GURU bisa jalan di satu komputer Windows tanpa internet, Supabase, atau login Google. Datanya disimpan otomatis di `Data SIM GURU/Database SIM GURU.xlsx`.

## Cara memakai

Ekstrak ZIP-nya, lalu klik dua kali `Jalankan SIM GURU.bat`. Node.js sudah ada di dalam paket. Panduan pengguna ada di [BACA-DULU.txt](../lokal/BACA-DULU.txt), dan aturan mengedit di Excel ada di sheet pertama file datanya.

## Cara kerja

- `lokal/layanan.mjs` meniru bagian Supabase yang dipakai aplikasi (data, login, siaran langsung), jadi kode halaman, aturan hak akses, dan perhitungan nilai sama dengan versi online.
- File di `supabase/migrations` dijalankan di PostgreSQL dalam memori ([PGlite](https://pglite.dev)). Isinya dimuat dari Excel saat mulai, dan ditulis balik sekitar satu detik setelah ada perubahan.
- Kalau Excel sedang membuka file itu, perubahan diamankan di file `(menunggu Excel ditutup)`, lalu digabung setelah Excel ditutup.
- Suntingan dari Excel dibaca otomatis. Isian yang tidak sah ditolak seluruhnya, admin diberi notifikasi, dan salinannya masuk folder `cadangan`.
- Kalau sheet yang sama berubah di aplikasi dan di Excel sekaligus, data aplikasi yang dipakai.

## Batasnya

- Hanya bisa dibuka dari komputer itu sendiri, jadi absensi memakai webcam komputer itu, bukan ponsel.
- Memori yang dipakai sekitar 0,5 GB. Pada uji 54.000 catatan kehadiran (300 siswa, 180 hari), memorinya sekitar 1,2 GB, waktu buka 13 detik, dan aplikasi tersendat sekitar 1,4 detik saat menyimpan. Untuk data sebesar itu versi online lebih cocok.
- Perubahan dalam satu sampai beberapa detik terakhir bisa hilang kalau listrik mati mendadak.
- Isi file Excel tidak terenkripsi. Siapa pun yang bisa membuka filenya bisa membaca datanya.

## Untuk pengembang

```bash
npm run paket:lokal      # membuat paket-lokal/SIM GURU, termasuk mengunduh node.exe resmi
npm run test:lokal       # sinkronisasi Excel
npm run test:e2e:lokal   # seluruh alur di Chrome terhadap paket (PW_CHANNEL=chrome)
npm run lokal            # layanan data saja, lalu di terminal lain: npm run dev:lokal
```
