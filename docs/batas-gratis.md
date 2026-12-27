# Batas paket gratis

SIM GURU bisa dijalankan tanpa layanan berbayar, tetapi **tidak ada jaminan gratis selamanya**. Kuota dan syaratnya ditentukan Supabase, Vercel, dan Google, dan bisa berubah kapan saja. Angka di bawah diperiksa pada 27 Desember 2026.

## Supabase Free

Rujukan: [harga Supabase](https://supabase.com/pricing)

| Kuota | Batas |
| --- | --- |
| Ukuran database | 500 MB |
| Pengguna aktif per bulan | 50.000 |
| Lalu lintas keluar | 5 GB, ditambah 5 GB dari cache |
| Koneksi realtime bersamaan | 200 |
| Pesan realtime per bulan | 2 juta |
| Proyek aktif | 2 |
| Cadangan otomatis | Tidak ada |

Dua hal yang paling terasa:

- **Proyek dijeda setelah satu minggu tanpa aktivitas.** Ini bisa terjadi saat libur sekolah. Pulihkan dari dashboard Supabase.
- **Database terus bertambah.** Absensi dan log aktivitas adalah penyumbang terbesarnya. Pantau di menu Usage atau Reports.

Paket berbayarnya mulai dari 25 dolar AS per bulan.

## Vercel Hobby

Rujukan: [paket Hobby](https://vercel.com/docs/plans/hobby), [syarat layanan](https://vercel.com/legal/terms)

| Kuota per bulan | Batas |
| --- | --- |
| Transfer data | 100 GB |
| Pemanggilan fungsi | 1 juta |
| CPU aktif | 4 jam |
| Memori | 360 GB-jam |

Kalau kuota habis, umumnya fitur itu baru bisa dipakai lagi setelah 30 hari.

**Perhatikan syaratnya.** Hobby hanya untuk pemakaian pribadi atau nonkomersial, dan syarat layanannya tidak merinci apakah pemakaian resmi oleh sekolah termasuk. Untuk mencoba sendiri atau dipakai satu guru, risikonya kecil. Sebelum dipakai resmi satu sekolah, apalagi sekolah swasta berbayar, tanyakan dulu ke Vercel atau siapkan paket Pro (20 dolar AS per pengguna per bulan). Kodenya Next.js biasa, jadi bisa juga dipindah ke hosting lain yang mendukung Node.js.

## Google

Login Google untuk data dasar (nama, email, foto) tidak dikenai biaya di sini. Jangan aktifkan layanan Google Cloud lain yang meminta penagihan.

## Supaya hemat

- Tutup sesi absensi setelah selesai, dan jangan biarkan halaman pemindai terbuka seharian.
- Pakai filter tanggal di rekap, terutama saat mengunduh.
- Periksa halaman pemakaian Supabase dan Vercel sebulan sekali.
