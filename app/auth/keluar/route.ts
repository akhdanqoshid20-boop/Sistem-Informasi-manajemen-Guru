import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { redirectTo } from "@/lib/utils";

/** Hanya POST, dan hanya dari situs sendiri, supaya tautan luar tidak bisa mengeluarkan pengguna. */
export async function POST(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new NextResponse(null, { status: 403 });
  const db = await createClient();
  await db.auth.signOut({ scope: "local" });
  return redirectTo("/login", 303);
}
