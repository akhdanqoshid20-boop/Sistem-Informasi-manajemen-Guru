import "server-only";
import { z } from "zod";
import { requireProfile, type Profile } from "@/lib/auth";
import { toUserMessage, UserError } from "@/lib/errors";
import { createClient, type Db } from "@/lib/supabase/server";

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

type Ctx = { db: Db; profile: Profile };

/**
 * Pembungkus semua Server Action: wajib login, validasi zod di server, dan error
 * diterjemahkan. Hak akses per baris tetap dijaga RLS dan fungsi database.
 */
export async function action<S extends z.ZodType, T>(
  schema: S, input: unknown, fn: (data: z.output<S>, ctx: Ctx) => Promise<T>, opts: { admin?: boolean } = {},
): Promise<ActionResult<T>> {
  const profile = await requireProfile();
  try {
    if (opts.admin && profile.role !== "administrator") throw new UserError("Hanya administrator yang boleh melakukan tindakan ini.");
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Isian belum lengkap.");
    return { ok: true, data: await fn(parsed.data, { db: await createClient(), profile }) };
  } catch (e) {
    const digest = (e as { digest?: string })?.digest;
    if (digest?.startsWith("NEXT_")) throw e;
    if (!(e instanceof UserError)) console.error("[action]", (e as { code?: string })?.code, (e as Error)?.message);
    return { ok: false, error: toUserMessage(e) };
  }
}
