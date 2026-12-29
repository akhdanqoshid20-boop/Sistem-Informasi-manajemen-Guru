@echo off
chcp 65001 >nul
title SIM GURU + HP
cd /d "%~dp0"
if not exist "sistem\node.exe" (
  echo.
  echo   File ZIP belum diekstrak.
  echo   Klik kanan file ZIP-nya, pilih "Extract All", lalu jalankan lagi dari folder hasilnya.
  echo.
  pause
  exit /b 1
)
"sistem\node.exe" "sistem\lokal\mulai.mjs" --hp
if errorlevel 1 pause
