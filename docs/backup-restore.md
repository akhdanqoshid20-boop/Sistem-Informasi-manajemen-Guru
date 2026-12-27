# Cadangan dan pemulihan

Paket gratis Supabase **tidak membuat cadangan otomatis** ([rujukan](https://supabase.com/pricing)). Jadi cadangan adalah tugas Anda. Saran saya: seminggu sekali, ditambah setiap sebelum impor besar, pembaruan aplikasi, dan akhir semester.

Cadangan berisi semua tabel SIM GURU beserta akun loginnya, termasuk token kartu QR. Kartu yang sudah dicetak tetap berlaku setelah pemulihan.

## Persiapan, cukup sekali

1. Pasang [Node.js](https://nodejs.org) 22 atau lebih baru, unduh kode ini, lalu jalankan `npm install`.
2. Di Supabase klik **Connect**, pilih **Session pooler**, lalu salin alamatnya. Session pooler dipakai karena koneksi langsung di paket gratis hanya lewat IPv6.
3. Buat file `.env.cadangan` di folder proyek:

   ```
   SUPABASE_DB_URL=postgresql://postgres.PROJECT_REF:PASSWORD@HOST_POOLER:5432/postgres
   ```

   Karakter khusus di password harus ditulis dalam bentuk kode, misalnya `#` menjadi `%23`, `@` menjadi `%40`, dan `&` menjadi `%26`.
4. Disarankan: di **Database Settings > SSL Configuration**, unduh sertifikatnya, lalu tambahkan baris `SUPABASE_DB_CA=lokasi/sertifikat.crt`. Dengan begitu identitas server ikut diperiksa.

File ini memuat password database. Git sudah mengabaikannya. Jangan dikirim ke siapa pun.

## Membuat cadangan

```bash
npm run cadangkan
```

Hasilnya satu file di folder `backup/`. Isinya data pribadi siswa dan tidak dienkripsi, jadi simpan di tempat yang aksesnya terbatas, idealnya dua tempat berbeda.

## Memulihkan ke proyek baru

Pakai cara ini kalau proyek lama rusak atau terhapus.

1. Buat proyek Supabase baru dan jalankan migration (langkah 1 sampai 4 di [panduan pemasangan](pemasangan.md)). Jangan login dulu.
2. Ganti `SUPABASE_DB_URL` di `.env.cadangan` ke proyek baru.
3. Jalankan:

   ```bash
   npm run pulihkan -- backup/sim-guru-NAMA-FILE.json.gz
   ```

4. Ganti kedua environment variable di Vercel lalu Redeploy, dan isi URL Configuration di Supabase.

Peran admin ikut pulih, jadi langkah admin pertama tidak perlu diulang.

## Mengembalikan proyek yang sama ke cadangan

Ini **menghapus semua data sekarang** dan menggantinya dengan isi cadangan. Buat cadangan baru dulu, untuk berjaga-jaga.

```bash
npm run cadangkan
npm run pulihkan -- backup/sim-guru-NAMA-FILE.json.gz --timpa
```

Anda akan diminta mengetik `TIMPA`. Seluruh proses berjalan dalam satu transaksi: kalau ada satu baris saja yang gagal, tidak ada yang berubah. Semua pengguna perlu login ulang sesudahnya.

## Latihan

Cadangan yang belum pernah dicoba belum bisa diandalkan. Setidaknya sekali per semester, pulihkan ke proyek Supabase kosong, cocokkan jumlah siswa dan satu rekap kelas, lalu hapus proyek latihan itu.
