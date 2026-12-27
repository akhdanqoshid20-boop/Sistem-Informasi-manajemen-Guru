# Panduan pemasangan

Ada empat bagian: database di Supabase, login di Google, aplikasi di Vercel, lalu admin pertama. Kerjakan berurutan, karena tiap bagian menghasilkan nilai yang dipakai bagian berikutnya.

Tampilan dashboard ketiga layanan ini kadang berubah. Kalau nama menunya sedikit berbeda, cari yang maknanya sama.

Siapkan catatan untuk nilai-nilai ini:

| Nilai | Didapat di | Boleh dilihat publik? |
| --- | --- | --- |
| Password database | Langkah 1 | **Tidak** |
| Project ref (contoh `abcdefghijkl`) | Langkah 1 | Ya |
| Project URL dan publishable key | Langkah 3 | Ya, pengamannya adalah aturan akses di database |
| Google Client ID | Langkah 4 | Ya |
| Google Client Secret | Langkah 4 | **Tidak** |

Nilai rahasia tidak pernah masuk ke GitHub, ke Vercel, ataupun ke chat. SIM GURU juga tidak membutuhkan `service_role` atau `sb_secret_...`.

## 1. Buat proyek Supabase

1. Daftar di [supabase.com](https://supabase.com), lalu klik **New project**.
2. Pilih region **Southeast Asia (Singapore)** supaya cepat diakses dari Indonesia.
3. Buat password database yang kuat dan simpan di pengelola kata sandi.
4. Tunggu sampai proyek siap. Project ref terlihat di alamat dashboard: `supabase.com/dashboard/project/<project-ref>`.

## 2. Buat tabelnya

Pilih **satu** cara saja.

**Cara A, lewat browser.** Buka **SQL Editor**, lalu untuk setiap file di bawah: salin seluruh isinya, tempel, klik **Run**, dan pastikan muncul "Success" sebelum lanjut. Urutannya tidak boleh tertukar.

1. [`20261227000100_skema_dasar.sql`](../supabase/migrations/20261227000100_skema_dasar.sql)
2. [`20261227000200_fungsi_akses_dan_trigger.sql`](../supabase/migrations/20261227000200_fungsi_akses_dan_trigger.sql)
3. [`20261227000300_rls_dan_hak_akses.sql`](../supabase/migrations/20261227000300_rls_dan_hak_akses.sql)
4. [`20261227000400_fungsi_bisnis.sql`](../supabase/migrations/20261227000400_fungsi_bisnis.sql)

Di GitHub, buka filenya lalu klik ikon salin di kanan atas kode. Kalau Supabase memperingatkan bahwa query ini "destructive", itu wajar karena skripnya mengatur ulang hak akses. Jalankan hanya pada proyek yang baru dan kosong.

**Cara B, lewat terminal.** Lebih enak kalau nanti ada pembaruan database.

```bash
npm install
npx supabase login
npx supabase link --project-ref PROJECT_REF_ANDA
npx supabase db push
```

## 3. Catat alamat dan key

Di Supabase, buka **Project Settings > API Keys**. Catat **Publishable key** (diawali `sb_publishable_`). Project URL-nya adalah `https://<project-ref>.supabase.co`.

## 4. Siapkan login Google

Di [Google Cloud Console](https://console.cloud.google.com):

1. Buat proyek baru, misalnya "SIM GURU".
2. Buka **Google Auth Platform**. Di **Branding**, isi nama aplikasi dan email dukungan.
3. Di **Audience**, pilih **External**. Kalau semua guru memakai Google Workspace sekolah yang sama, pilih **Internal** supaya akun luar tidak bisa login sama sekali.
4. Untuk External, klik **Publish app**. Selama statusnya masih Testing, hanya email yang Anda daftarkan sebagai test user yang bisa login.
5. Di **Data Access**, pastikan ada `openid`, `userinfo.email`, dan `userinfo.profile`. Jangan tambah yang lain.
6. Di **Clients**, klik **Create client**, pilih **Web application**, lalu isi **Authorized redirect URIs** dengan:

   ```
   https://PROJECT_REF_ANDA.supabase.co/auth/v1/callback
   ```

7. Simpan Client ID dan Client Secret.

Kembali ke Supabase, buka **Authentication > Sign In / Providers**:

1. Aktifkan **Google**, tempel Client ID dan Client Secret, lalu simpan.
2. Matikan **Email**. SIM GURU hanya memakai Google, jadi pintu lain sebaiknya ditutup.

Layar persetujuan Google akan menampilkan alamat `<project-ref>.supabase.co`. Itu normal. Rujukan resminya ada di [dokumentasi Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google).

## 5. Kode di GitHub

Kodenya sudah ada di repository ini, jadi tidak ada yang perlu dibuat. Repository ini **publik**, artinya siapa pun bisa membaca isinya. Tidak ada rahasia di dalamnya, dan jangan pernah mengunggah data siswa ke sini. Kalau ingin menutupnya, buka **Settings > General > Change visibility**. Dua kebiasaan penting:

- File `.env.local`, `.env.cadangan`, dan folder `backup/` sudah diabaikan Git. Jangan dipaksa masuk.
- Setiap perubahan di branch `main` otomatis dipasang ulang oleh Vercel.

Untuk mengubah kode dari komputer:

```bash
git clone https://github.com/akhdanqoshid20-boop/Sistem-Informasi-manajemen-Guru.git
cd Sistem-Informasi-manajemen-Guru
# ubah kodenya, lalu
git add .
git commit -m "Jelaskan perubahannya"
git push
```

## 6. Pasang di Vercel

Baca dulu [syarat paket gratis Vercel](batas-gratis.md#vercel-hobby), karena paket itu khusus pemakaian pribadi atau nonkomersial.

1. Masuk ke [vercel.com](https://vercel.com) memakai akun GitHub.
2. Klik **Add New > Project**, lalu **Import** repository ini. Vercel mengenali Next.js sendiri.
3. Isi **Environment Variables**:

   | Nama | Nilai |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://PROJECT_REF_ANDA.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |

4. Klik **Deploy**, lalu catat alamatnya, misalnya `https://sim-guru-anda.vercel.app`.

Kedua nilai itu dibaca saat proses build. Kalau nanti Anda mengubahnya, lakukan **Redeploy**.

## 7. Daftarkan alamat aplikasi di Supabase

Tanpa langkah ini, login akan kembali ke alamat yang salah. Buka **Authentication > URL Configuration**:

- **Site URL**: `https://sim-guru-anda.vercel.app`
- **Redirect URLs**: `https://sim-guru-anda.vercel.app/**`

Tambahkan `http://localhost:3000/**` hanya kalau Anda juga menjalankannya di komputer sendiri.

## 8. Jadikan diri Anda admin pertama

Di **SQL Editor**, jalankan ini dengan email Google Anda:

```sql
select private.jadikan_admin('email-anda@gmail.com');
```

Perintah ini bisa dijalankan sebelum atau sesudah login pertama. Hanya orang yang bisa masuk ke dashboard Supabase Anda yang dapat menjalankannya, jadi tidak ada jalan menjadi admin dari dalam aplikasi tanpa diangkat admin lain.

Buka alamat aplikasi, klik **Lanjutkan dengan Google**, dan Anda akan sampai di dashboard. Lanjutkan ke [Mulai memakai](pemakaian.md).

## Kalau ada yang tidak jalan

| Gejala | Penyebab yang paling sering |
| --- | --- |
| `redirect_uri_mismatch` dari Google | Redirect URI di langkah 4 tidak persis sama. Periksa `https`, project ref, dan garis miring di akhir. |
| Google menolak dengan "access blocked" atau meminta test user | Aplikasi di menu Audience belum dipublikasikan. |
| Setelah login malah ke `localhost` | Site URL di langkah 7 belum diganti. |
| Tertahan di halaman "menunggu persetujuan" | Akun belum disetujui. Untuk admin pertama, jalankan langkah 8 dengan email yang sama persis. |
| Error tentang `NEXT_PUBLIC_SUPABASE_URL` | Environment variable belum diisi, atau belum Redeploy sesudah diisi. |
| Aplikasi tidak bisa memuat data setelah lama tidak dipakai | Proyek Supabase gratis dijeda. Buka dashboard Supabase lalu pulihkan proyeknya. |
| Kamera tidak menyala | Izinkan kamera di pengaturan browser. Kamera hanya bekerja di alamat `https` atau `localhost`. |
