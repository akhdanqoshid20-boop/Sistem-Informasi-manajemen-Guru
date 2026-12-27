# Memasang di domain dan hosting sendiri

Paket ini sudah jadi. Anda tidak perlu menjalankan `npm install` atau build.

## Pastikan hostingnya cocok

SIM GURU adalah aplikasi Node.js, bukan kumpulan file HTML atau PHP. Hosting Anda harus punya **Node.js 22 atau lebih baru** (versi 20.9 masih jalan, tapi dukungannya segera berakhir). Di cPanel, cirinya ada menu **Setup Node.js App**. Kalau menu itu tidak ada, tanyakan ke penyedia hosting atau pakai Vercel, yang juga bisa memakai domain Anda sendiri.

HTTPS wajib aktif, karena browser hanya mengizinkan kamera di alamat `https`.

## 1. Siapkan Supabase dan Google

Kerjakan langkah 1 sampai 4 di [panduan pemasangan](https://github.com/akhdanqoshid20-boop/Sistem-Informasi-manajemen-Guru/blob/main/docs/pemasangan.md). Empat file SQL yang diminta juga ada di folder `database` dalam paket ini.

## 2. Unggah lewat cPanel

1. Buka **File Manager**, masuk ke folder utama akun (satu tingkat di atas `public_html`), lalu unggah ZIP-nya.
2. Klik kanan ZIP itu, pilih **Extract**. Hasilnya folder `sim-guru`. Jangan ekstrak di dalam `public_html`.
3. Buka `sim-guru/konfigurasi.env` dengan **Edit**. Kalau tidak bisa, isi lewat **Environment variables** di langkah berikutnya. Ganti dua nilainya:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF_ANDA.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Jangan isi dengan `sb_secret_...`, password database, atau Google Client Secret.

## 3. Jalankan

Buka **Setup Node.js App > Create Application**, lalu isi:

| Kolom | Isi |
| --- | --- |
| Node.js version | 22, atau minimal 20.9 |
| Application mode | Production |
| Application root | `sim-guru` |
| Application URL | Domain atau subdomain Anda |
| Application startup file | `app.js` |

Klik **Create**. Tombol **Run NPM Install** tidak perlu ditekan. Setiap kali `konfigurasi.env` diubah, klik **Restart**.

Aplikasi harus berada di akar domain atau subdomain, misalnya `guru.sekolah.sch.id`, bukan di `sekolah.sch.id/guru`.

## 4. Daftarkan domain dan admin

1. Di Supabase, buka **Authentication > URL Configuration**. Isi Site URL dengan `https://domain-anda` dan Redirect URLs dengan `https://domain-anda/**`.
2. Di **SQL Editor**, jalankan `select private.jadikan_admin('email-anda@gmail.com');`
3. Buka domainnya lalu klik **Lanjutkan dengan Google**.

## Di VPS

Ekstrak paketnya, isi `konfigurasi.env`, lalu jalankan `PORT=3000 SIMGURU_HOST=127.0.0.1 node app.js` lewat systemd atau PM2. Pasang Nginx atau Caddy di depannya untuk HTTPS, dan teruskan header `Host` serta `X-Forwarded-Proto`.

## Kalau tidak jalan

| Gejala | Yang diperiksa |
| --- | --- |
| Halaman "Hampir selesai" | Ikuti pesannya, perbaiki `konfigurasi.env`, lalu Restart |
| Error 503 dari hosting | Versi Node.js, startup file `app.js`, dan log aplikasi. Bisa juga batas memori paket hosting terlalu kecil |
| Yang tampil daftar file | Application URL belum mengarah ke aplikasi |
| Setelah login kembali ke alamat lain | URL Configuration di Supabase |
| Kamera tidak menyala | Domain belum memakai HTTPS, atau izin kamera ditolak |

## Memperbarui

Buat cadangan data dulu. Hentikan aplikasi, simpan salinan `konfigurasi.env`, hapus folder `sim-guru`, ekstrak paket baru, kembalikan `konfigurasi.env`, lalu jalankan lagi. Data siswa aman karena tersimpan di Supabase, bukan di hosting.
