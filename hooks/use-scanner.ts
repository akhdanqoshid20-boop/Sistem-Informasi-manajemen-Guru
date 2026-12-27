"use client";

import type { Html5Qrcode } from "html5-qrcode";
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraState = "mati" | "menyalakan" | "aktif" | "gagal";
type Camera = { id: string; label: string };

const reason = (e: unknown) => {
  const s = `${(e as { name?: string })?.name ?? ""} ${String(e)}`;
  if (/NotAllowed|Permission/i.test(s)) return "Izin kamera ditolak. Buka pengaturan situs di peramban, izinkan Kamera, lalu coba lagi.";
  if (/NotFound|Overconstrained|no camera/i.test(s)) return "Kamera tidak ditemukan di perangkat ini. Anda tetap bisa mengisi absensi manual.";
  if (/NotReadable|TrackStart/i.test(s)) return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
  return "Kamera tidak bisa dinyalakan. Muat ulang halaman, atau isi absensi manual.";
};

/** Mengelola siklus hidup kamera html5-qrcode. onScan menerima isi mentah setiap QR yang terbaca. */
export function useScanner(elementId: string, onScan: (text: string) => void) {
  const scanner = useRef<Html5Qrcode | null>(null);
  const handler = useRef(onScan);
  const [state, setState] = useState<CameraState>("mati");
  const [error, setError] = useState("");
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [cameraId, setCameraId] = useState("");
  useEffect(() => { handler.current = onScan; });

  const stop = useCallback(async () => {
    const s = scanner.current;
    scanner.current = null;
    if (s) { try { await s.stop(); s.clear(); } catch { /* kamera memang belum sempat menyala */ } }
    setState("mati");
  }, []);

  const start = useCallback(async (id?: string) => {
    await stop();
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setState("gagal");
      setError("Kamera hanya bisa dipakai lewat alamat https:// di peramban yang mendukung.");
      return;
    }
    setState("menyalakan");
    try {
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
      const s = new Html5Qrcode(elementId, { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], useBarCodeDetectorIfSupported: true, verbose: false });
      scanner.current = s;
      await s.start(id ? { deviceId: { exact: id } } : { facingMode: "environment" }, {
        fps: 12, qrbox: (w, h) => { const side = Math.max(120, Math.floor(Math.min(w, h) * 0.72)); return { width: side, height: side }; },
      }, (text) => handler.current(text), undefined);
      // Pengguna berpindah halaman saat kamera masih menyala.
      if (scanner.current !== s) { await s.stop().catch(() => {}); return; }
      setState("aktif");
      setCameraId(s.getRunningTrackSettings().deviceId ?? id ?? "");
      setCameras(await Html5Qrcode.getCameras().catch(() => []));
    } catch (e) {
      scanner.current = null;
      setState("gagal");
      setError(reason(e));
    }
  }, [elementId, stop]);

  useEffect(() => () => { const s = scanner.current; scanner.current = null; if (s) void s.stop().catch(() => {}); }, []);
  return { state, error, cameras, cameraId, start, stop };
}
