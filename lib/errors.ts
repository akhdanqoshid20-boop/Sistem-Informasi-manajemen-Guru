type DbError = { message: string; code?: string };

/** Pesan yang boleh dibaca pengguna. Detail teknis hanya masuk log server. */
export class UserError extends Error {}

// Pesan RAISE dari fungsi SQL kita sudah berbahasa Indonesia; sisanya diterjemahkan.
const BY_CODE: Record<string, string> = {
  "23505": "Data yang sama sudah ada. Gunakan kode atau nama lain.",
  "23503": "Data ini masih dipakai oleh data lain, jadi tidak bisa dihapus.",
  "23514": "Ada isian yang tidak sesuai ketentuan.",
  "22P02": "Format data tidak sesuai.",
  "42501": "Anda tidak punya hak akses untuk tindakan ini.",
  P0002: "Data tidak ditemukan.",
  PGRST116: "Data tidak ditemukan.",
};
const NATIVE = /violates|permission denied|invalid input|duplicate key|JSON object|row-level security|does not exist/i;

export function toUserMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  const err = e as DbError;
  if (err?.code && BY_CODE[err.code]) return NATIVE.test(err.message) ? BY_CODE[err.code] : err.message;
  if (err?.code === "22023") return err.message;
  return "Terjadi gangguan saat memproses data. Coba lagi sebentar.";
}

/** Mengambil data dari hasil layanan data atau melempar errornya. */
export function unwrap<T>(res: { data: T; error: DbError | null }): NonNullable<T> {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return res.data as NonNullable<T>;
}
