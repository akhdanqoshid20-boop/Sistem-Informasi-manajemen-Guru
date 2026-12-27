"use client";

import { BookOpen, ClipboardList, FileBarChart, GraduationCap, LayoutDashboard, ScanQrCode, Settings, Shapes, SquarePen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/siswa", label: "Data Siswa", icon: GraduationCap },
  { href: "/kelas", label: "Tingkatan & Kelas", icon: Shapes },
  { href: "/mata-pelajaran", label: "Mata Pelajaran", icon: BookOpen },
  { href: "/absensi", label: "Absensi QR", icon: ScanQrCode },
  { href: "/rekap-kehadiran", label: "Rekap Kehadiran", icon: ClipboardList },
  { href: "/nilai", label: "Pengolahan Nilai", icon: SquarePen },
  { href: "/laporan", label: "Laporan", icon: FileBarChart },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

export function Nav({ onNavigate, mobile }: { onNavigate?: () => void; mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-navy-deep px-3 py-5 text-white">
      <Link href="/dashboard" onClick={onNavigate} className="mb-7 flex items-center gap-3 px-2 text-lg font-extrabold tracking-tight">
        <LogoMark light /> SIM GURU
      </Link>
      <nav aria-label="Menu utama" className="space-y-1">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold", active ? (mobile ? "bg-white text-primary" : "nav-tab") : "text-navy-soft hover:bg-white/10 hover:text-white")}
            >
              <Icon className="size-[18px]" aria-hidden /> {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
