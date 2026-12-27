# Pengujian

## Tes otomatis

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Tes database dan alur lengkap butuh [Docker](https://www.docker.com) karena memakai Supabase lokal. Tes ini menolak berjalan ke database online, jadi data sekolah aman.

```bash
npx supabase start
npx supabase status          # salin API URL dan publishable key ke .env.local
npx supabase db reset        # mengosongkan database LOKAL
npm run test:db

npx supabase db reset
npx playwright install chrome
npm run build
PW_CHANNEL=chrome npm run test:e2e
```

| Kelompok | Yang diperiksa |
| --- | --- |
| Unit | Nilai akhir, bobot, persentase kehadiran, pembacaan CSV dan tanggal |
| Database | Akses antarguru, percobaan menaikkan peran sendiri, pemindaian bersamaan, QR kelas lain, bobot, impor, dan log |
| Alur lengkap | Persetujuan akun sampai unduhan laporan, di Chrome dengan kamera simulasi dan ukuran layar ponsel |

## Yang harus Anda coba sendiri setelah online

Tes otomatis tidak bisa mencakup akun dan perangkat asli Anda.

- [ ] Buat cadangan pertama.
- [ ] Login Google dengan akun admin.
- [ ] Login dengan akun Google kedua. Pastikan tertahan di halaman menunggu, lalu setujui dari akun admin.
- [ ] Guru kedua hanya melihat kelas yang ditugaskan.
- [ ] Impor 3 siswa percobaan, lalu cetak kartunya di kertas.
- [ ] Pindai kartu cetak dengan ponsel yang akan dipakai, di ruang kelas sebenarnya. Coba juga di iPhone kalau ada guru yang memakainya.
- [ ] Buka sesi yang sama di laptop dan lihat hasil pindai muncul sendiri.
- [ ] Isi nilai, unduh PDF dan Excel, lalu cocokkan satu nilai akhir dengan hitungan tangan.

Siswa yang sudah punya absensi atau nilai sengaja tidak bisa dihapus, supaya riwayat tidak hilang. Jadi buatlah [cadangan](backup-restore.md) sebelum mulai mencoba, lalu pulihkan dengan `--timpa` setelah selesai agar data percobaan bersih.
