"use client";

import { Bell, History, LogOut, Menu as MenuIcon, Smartphone, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GlobalSearch } from "@/components/layout/global-search";
import { Nav } from "@/components/layout/nav";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Menu, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { createClient } from "@/lib/supabase/client";
import { initials } from "@/utils/format";

export function Topbar({ schoolName, user, unread }: {
  schoolName: string; unread: number; user: { id: string; name: string; email: string; roleLabel: string };
}) {
  const [nav, setNav] = useState(false);
  const router = useRouter();
  const logout = useRef<HTMLFormElement>(null);

  // Notifikasi baru langsung menambah angka di lonceng.
  useEffect(() => {
    const db = createClient();
    const ch = db.channel(`notif-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => router.refresh())
      .subscribe();
    return () => { void db.removeChannel(ch); };
  }, [user.id, router]);

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-card px-3 sm:gap-3 sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" onClick={() => setNav(true)}><MenuIcon /></Button>
      <p className="min-w-0 flex-1 truncate font-bold text-primary">{schoolName}</p>
      <GlobalSearch />
      <Button asChild variant="ghost" size="icon">
        <Link href="/notifikasi" aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"} className="relative">
          <Bell />
          {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
        </Link>
      </Button>
      <Menu trigger={
        <button type="button" aria-label="Menu akun" className="flex items-center gap-2.5 rounded-lg p-1 text-left hover:bg-muted">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-xs font-bold text-white">{initials(user.name) || "?"}</span>
          <span className="hidden max-w-40 pr-1 leading-tight md:block">
            <span className="block truncate text-sm font-semibold">{user.name}</span>
            <span className="block text-xs text-muted-foreground">{user.roleLabel}</span>
          </span>
        </button>
      }>
        <p className="px-3 py-2 text-xs text-muted-foreground">{user.email}</p>
        <MenuItem onSelect={() => router.push("/profil")}><UserRound /> Profil saya</MenuItem>
        <MenuItem onSelect={() => router.push("/aktivitas")}><History /> Riwayat aktivitas</MenuItem>
        <MenuItem onSelect={() => router.push("/hp")}><Smartphone /> Buka di HP</MenuItem>
        <MenuSeparator />
        <MenuItem danger onSelect={() => logout.current?.requestSubmit()}><LogOut /> Keluar</MenuItem>
      </Menu>
      <form ref={logout} action="/auth/keluar" method="post" hidden />
      <Dialog open={nav} onOpenChange={setNav} title="Menu" side="left"><Nav mobile onNavigate={() => setNav(false)} /></Dialog>
    </header>
  );
}
