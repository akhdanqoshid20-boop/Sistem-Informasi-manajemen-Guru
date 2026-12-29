import { writeFileSync } from "node:fs";
import type { BrowserContext } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import QRCode from "qrcode";
import { SESSION_COOKIE } from "@/lib/env";
import { API_URL, PASSWORD, PUBLISHABLE_KEY } from "../integration/helpers";

export const BASE = "http://127.0.0.1:3210";

/** Sesi dibuat langsung dengan kata sandi lalu dipasang sebagai cookie. Formulir masuknya diuji di tests/lokal/masuk.spec.ts. */
export async function loginAs(context: BrowserContext, email: string) {
  const jar = new Map<string, string>();
  const c = createServerClient(API_URL, PUBLISHABLE_KEY, {
    cookieOptions: SESSION_COOKIE,
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (items) => items.forEach((i) => jar.set(i.name, i.value)) },
  });
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  await context.addCookies([...jar].map(([name, value]) => ({ name, value, url: BASE })));
}

/** Video y4m untuk kamera palsu Chrome: setiap QR tampil bergantian dengan jeda kosong. */
export function qrVideo(path: string, payloads: string[], seconds = 2) {
  const W = 640, H = 480, FPS = 5, frames: Buffer[] = [Buffer.from(`YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`)];
  const chroma = Buffer.alloc((W * H) / 2, 128);
  const push = (luma: Buffer, n: number) => { for (let i = 0; i < n; i++) frames.push(Buffer.from("FRAME\n"), luma, chroma); };
  for (const p of payloads) {
    const { modules } = QRCode.create(p, { errorCorrectionLevel: "M" });
    const luma = Buffer.alloc(W * H, 235), px = Math.floor(260 / modules.size), x0 = (W - px * modules.size) >> 1, y0 = (H - px * modules.size) >> 1;
    for (let r = 0; r < modules.size; r++) for (let c = 0; c < modules.size; c++) if (modules.get(r, c)) for (let y = 0; y < px; y++) luma.fill(16, (y0 + r * px + y) * W + x0 + c * px, (y0 + r * px + y) * W + x0 + (c + 1) * px);
    push(luma, FPS * seconds);
    push(Buffer.alloc(W * H, 235), FPS);
  }
  writeFileSync(path, Buffer.concat(frames));
}
