#!/bin/bash
# Dipakai untuk "Jalankan MTeacher.command" dan "Jalankan MTeacher + HP.command" di macOS.
cd "$(dirname "$0")" || exit 1
printf '\033]0;MTeacher\007'
if [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" != "1" ]; then
  printf '\n  Paket ini untuk Mac dengan chip Apple (M1 atau lebih baru). Mac ini memakai chip Intel.\n\n'
  exit 1
fi
if [ ! -x "sistem/node" ]; then
  printf '\n  Isi folder MTeacher tidak lengkap.\n  Klik dua kali file ZIP-nya lagi, lalu jalankan dari folder hasilnya.\n\n'
  exit 1
fi
case "$0" in *HP.command) MODE=--hp ;; *) MODE= ;; esac
exec ./sistem/node sistem/lokal/mulai.mjs $MODE
