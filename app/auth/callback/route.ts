import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const to = (path: string) => NextResponse.redirect(new URL(path, request.nextUrl.origin));

  if (searchParams.get("error") === "access_denied") return to("/login?error=dibatalkan");
  if (!code) return to("/login?error=gagal");
  const db = await createClient();
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("[auth/callback]", error.code, error.message);
    return to("/login?error=gagal");
  }
  return to(safeNext(searchParams.get("next")));
}
