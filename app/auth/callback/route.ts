import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { redirectTo, safeNext } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (searchParams.get("error") === "access_denied") return redirectTo("/login?error=dibatalkan");
  if (!code) return redirectTo("/login?error=gagal");
  const db = await createClient();
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("[auth/callback]", error.code, error.message);
    return redirectTo("/login?error=gagal");
  }
  return redirectTo(safeNext(searchParams.get("next")));
}
