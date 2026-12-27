"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [["/pengaturan/sekolah", "Profil sekolah"], ["/pengaturan/tahun-ajaran", "Tahun ajaran"], ["/pengaturan/predikat", "KKM dan predikat"], ["/pengaturan/akun", "Akun guru"]];

export function SettingsTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Bagian pengaturan" className="mb-6 flex gap-1 overflow-x-auto border-b">
      {TABS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cn("whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold", path === href ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}</Link>)}
    </nav>
  );
}
