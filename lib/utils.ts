import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Hanya menerima path internal, supaya parameter ?next= tidak bisa mengalihkan ke situs lain. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\\\u0000-\u001f]/.test(next)) return fallback;
  return next;
}

/** Location relatif: di hosting dengan reverse proxy, server tidak selalu tahu domain aslinya. */
export const redirectTo = (path: string, status = 307) => new Response(null, { status, headers: { Location: path } });
