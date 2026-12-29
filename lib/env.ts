const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Versi komputer: login dengan kata sandi dan data disimpan di file Excel. Lihat docs/versi-komputer.md. */
export const MODE_LOKAL = process.env.NEXT_PUBLIC_MODE_LOKAL === "1";

export function supabaseEnv() {
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi. Lihat .env.example.");
  }
  return { url, key };
}
