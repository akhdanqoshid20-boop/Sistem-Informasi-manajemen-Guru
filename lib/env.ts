const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Nama tetap, karena alamat dari laptop dan dari HP berbeda. */
export const SESSION_COOKIE = { name: "mteacher-sesi" };

/** Alamat layanan data di komputer ini. */
export function supabaseEnv() {
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi. Lihat lokal/lokal.env.");
  }
  return { url, key };
}
