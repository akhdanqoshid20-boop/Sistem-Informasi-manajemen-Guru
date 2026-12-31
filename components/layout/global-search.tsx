"use client";

import { BookOpen, GraduationCap, Search, Shapes } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { globalSearch, type SearchHit } from "@/app/(app)/actions";

const KIND = {
  siswa: { icon: GraduationCap, href: (h: SearchHit) => `/siswa/${h.id}` },
  kelas: { icon: Shapes, href: (h: SearchHit) => `/kelas/${h.id}` },
  mapel: { icon: BookOpen, href: (h: SearchHit) => `/mata-pelajaran?q=${encodeURIComponent(h.title)}` },
};

const diam = () => () => {};

export function GlobalSearch() {
  const mac = useSyncExternalStore(diam, () => /Mac/.test(navigator.platform), () => false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<{ q: string; hits: SearchHit[]; error?: string }>({ q: "", hits: [] });
  const q = query.trim();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (q.length < 2) return;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await globalSearch(q).catch(() => null);
      if (!stale) setState(r?.ok ? { q, hits: r.data } : { q, hits: [], error: "Pencarian gagal. Coba lagi." });
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [q]);

  return (
    <>
      <Button variant="outline" className="hidden w-56 justify-start font-normal text-muted-foreground md:flex" onClick={() => setOpen(true)}>
        <Search /> Cari <kbd className="ml-auto rounded bg-muted px-1.5 text-xs">{mac ? "⌘ K" : "Ctrl K"}</kbd>
      </Button>
      <Button variant="ghost" size="icon" className="md:hidden" aria-label="Cari" onClick={() => setOpen(true)}><Search /></Button>
      <Dialog open={open} onOpenChange={setOpen} title="Cari siswa, kelas, atau mata pelajaran">
        <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ketik nama, NIS, atau kode" aria-label="Kata kunci" />
        <div className="mt-4 min-h-32" aria-live="polite">
          {q.length < 2 ? <p className="text-sm text-muted-foreground">Ketik minimal dua huruf.</p>
            : state.q !== q ? <p className="text-sm text-muted-foreground">Mencari…</p>
            : state.error ? <p className="text-sm text-danger">{state.error}</p>
            : !state.hits.length ? <p className="text-sm text-muted-foreground">Tidak ada hasil untuk “{q}”.</p>
            : (
              <ul className="-mx-2">
                {state.hits.map((h) => {
                  const { icon: Icon, href } = KIND[h.type];
                  return (
                    <li key={h.type + h.id}>
                      <Link href={href(h)} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-muted">
                        <Icon className="size-4 text-sky" aria-hidden />
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.title}</span>
                        <span className="text-xs text-muted-foreground">{h.subtitle}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
      </Dialog>
    </>
  );
}
