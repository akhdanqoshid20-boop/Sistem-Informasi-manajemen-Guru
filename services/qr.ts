import "server-only";
import { toString } from "qrcode";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

/** Isi QR hanya awalan versi dan token acak. Tidak ada nama, NIS, atau data lain. */
export const qrPayload = (token: string) => `SG1:${token}`;

export async function getQrCodes(studentIds: string[]): Promise<Map<string, { payload: string; svg: string }>> {
  if (!studentIds.length) return new Map();
  const db = await createClient();
  const rows: { student_id: string; token: string }[] = [];
  // Dipecah supaya URL permintaan tidak terlalu panjang.
  for (let i = 0; i < studentIds.length; i += 100) {
    rows.push(...unwrap(await db.from("student_qr_tokens").select("student_id, token").is("revoked_at", null).in("student_id", studentIds.slice(i, i + 100))));
  }
  return new Map(await Promise.all(rows.map(async (r) => {
    const payload = qrPayload(r.token);
    return [r.student_id, { payload, svg: await toString(payload, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) }] as const;
  })));
}
