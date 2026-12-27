"use client";

import { UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import { enrollStudents } from "../actions";
import { findCandidates, type Candidate } from "./find-candidates";

/** Menempatkan siswa ke kelas: siswa baru, pindahan, atau kenaikan kelas dari tahun lalu. */
export function EnrollDialog({ classId, className, yearId, years }: { classId: string; className: string; yearId: string; years: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState("");
  const [q, setQ] = useState("");
  const [state, setState] = useState<{ key: string; rows: Candidate[]; error?: string } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const { pending, run } = useAction();
  const key = `${source}|${q.trim()}`;

  useEffect(() => {
    if (!open) return;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await findCandidates({ yearId, sourceYearId: source, q: q.trim() }).catch(() => null);
      if (!stale) setState(r?.ok ? { key, rows: r.data } : { key, rows: [], error: r ? r.error : "Daftar siswa gagal dimuat." });
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [open, source, q, yearId, key]);

  const rows = state?.rows ?? [];
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });
  return (
    <>
      <Button onClick={() => { setPicked(new Set()); setState(null); setOpen(true); }}><UserPlus /> Masukkan siswa</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Masukkan siswa ke ${className}`} description="Hanya siswa aktif yang belum punya kelas pada tahun ajaran ini.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Asal">{(p) => <Select {...p} value={source} onChange={(e) => { setSource(e.target.value); setPicked(new Set()); }}><option value="">Semua siswa</option>{years.filter((y) => y.id !== yearId).map((y) => <option key={y.id} value={y.id}>Kelas {y.name}</option>)}</Select>}</Field>
          <Field label="Cari nama, NIS, atau kelas">{(p) => <Input {...p} type="search" value={q} onChange={(e) => setQ(e.target.value)} />}</Field>
        </div>
        <div className="mt-4 max-h-72 overflow-y-auto rounded-lg border" aria-busy={state?.key !== key}>
          {state?.key !== key ? <p className="p-4 text-sm text-muted-foreground">Memuat…</p> : state.error ? <p className="p-4 text-sm text-danger">{state.error}</p>
            : !rows.length ? <p className="p-4 text-sm text-muted-foreground">Tidak ada siswa yang cocok.</p> : (
              <>
                <label className="flex items-center gap-3 border-b bg-muted/60 px-4 py-2.5 text-sm font-semibold">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={rows.every((r) => picked.has(r.id))} onChange={(e) => setPicked(e.target.checked ? new Set([...picked, ...rows.map((r) => r.id)]) : new Set())} /> Pilih semua ({rows.length})
                </label>
                {rows.map((r) => (
                  <label key={r.id} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted">
                    <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                    <span className="min-w-0 flex-1 truncate font-medium">{r.full_name}</span><span className="text-xs text-muted-foreground">{r.from_class ?? r.nis}</span>
                  </label>
                ))}
              </>
            )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button pending={pending} disabled={!picked.size} onClick={() => run(() => enrollStudents(classId, [...picked]), { success: (n) => `${n} siswa masuk ke ${className}.`, onSuccess: () => setOpen(false) })}>Masukkan {picked.size || ""} siswa</Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
