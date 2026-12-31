# Pengujian

```bash
npm run lint
npm run typecheck
npm test               # perhitungan nilai dan sinkronisasi Excel
npm run paket          # diperlukan sebelum tes berikutnya
npm run test:e2e       # login, hak akses, dan alur lengkap di Chrome
```

Semua tes memakai folder sementara, jadi data sekolah tidak tersentuh. Kalau Playwright belum punya browser, tambahkan `PW_CHANNEL=chrome` untuk memakai Chrome yang terpasang.

| Kelompok | Yang diperiksa |
| --- | --- |
| Unit | Nilai akhir, bobot, persentase kehadiran, pembacaan CSV dan tanggal |
| Excel | Muat ulang data, baris baru dari Excel, isian salah, file terkunci, bentrokan, file rusak |
| Database | Akses antarguru, percobaan menaikkan peran sendiri, pemindaian bersamaan, QR kelas lain, bobot, impor, dan log |
| HP | Peringatan sertifikat, login, kamera simulasi, siaran ke laptop, dan penolakan akses dari jaringan |
| Alur lengkap | Persetujuan akun sampai unduhan laporan, dengan kamera simulasi dan ukuran layar ponsel |

## Yang perlu dicoba di laptop aslinya

- [ ] Di Mac: izinkan `Jalankan MTeacher.command` di Privasi & Keamanan, lalu coba simpan data saat Excel terbuka.
- [ ] Klik dua kali `Jalankan MTeacher.bat`, lalu buat akun admin.
- [ ] Tambah 3 siswa percobaan, tutup aplikasi, buka lagi, dan pastikan datanya masih ada.
- [ ] Buka file datanya di Microsoft Excel, ubah satu nama siswa, simpan, tutup, lalu muat ulang halaman aplikasi.
- [ ] Cetak satu kartu QR dan pindai dengan webcam.
- [ ] Jalankan `Jalankan MTeacher + HP.bat`, buka di Chrome HP, lalu pindai kartunya.
- [ ] Isi nilai, unduh PDF dan Excel, lalu cocokkan satu nilai akhir dengan hitungan tangan.

## Di GitHub

`uji-paket.yml` membuat paketnya, lalu menjalankannya di mesin macOS (chip Apple) dan Windows sungguhan. Peringatan keamanan saat klik dua kali, Microsoft Excel, dan HP asli tetap perlu dicoba manual.
