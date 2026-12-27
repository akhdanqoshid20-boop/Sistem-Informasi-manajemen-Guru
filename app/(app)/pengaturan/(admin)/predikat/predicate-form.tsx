"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import type { Predicate } from "@/utils/grades";
import { savePredicates } from "../actions";

type Row = { key: string; predicate: string; min: string; description: string };
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(",", ".")));

export function PredicateForm({ passing, predicates }: { passing: number; predicates: Predicate[] }) {
  const [kkm, setKkm] = useState(String(passing));
  const [rows, setRows] = useState<Row[]>(() => predicates.map((p) => ({ key: p.predicate, predicate: p.predicate, min: String(p.min_score), description: p.description })));
  const { pending, run } = useAction();
  const edit = (key: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const sorted = rows.map((r) => num(r.min)).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
  const upper = (min: number) => sorted.find((n) => n > min);
  return (
    <Card className="max-w-3xl p-5 sm:p-6">
      <form onSubmit={(e) => { e.preventDefault(); run(() => savePredicates(num(kkm), rows.map((r) => ({ predicate: r.predicate, min_score: num(r.min), description: r.description }))), { success: "KKM dan predikat disimpan." }); }}>
        <Field label="Batas ketuntasan (KKM)" required className="max-w-48">{(p) => <Input {...p} inputMode="decimal" value={kkm} onChange={(e) => setKkm(e.target.value)} />}</Field>
        <h2 className="mb-1 mt-7 font-bold">Predikat</h2>
        <p className="mb-4 text-sm text-muted-foreground">Setiap predikat berlaku mulai dari batas bawahnya. Satu predikat harus mulai dari 0.</p>
        <ul className="space-y-2">
          {rows.map((r, i) => {
            const min = num(r.min), next = upper(min);
            return (
              <li key={r.key} className="grid grid-cols-[4.5rem_5.5rem_1fr_2.5rem] items-center gap-2 sm:grid-cols-[5rem_6rem_9rem_1fr_2.5rem]">
                <Input aria-label={`Predikat ${i + 1}`} required maxLength={5} className="text-center font-bold" value={r.predicate} onChange={(e) => edit(r.key, { predicate: e.target.value })} />
                <Input aria-label={`Batas bawah ${r.predicate}`} required inputMode="decimal" className="text-right" value={r.min} onChange={(e) => edit(r.key, { min: e.target.value })} />
                <span className="tabular hidden text-sm text-muted-foreground sm:block">{Number.isNaN(min) ? "-" : next === undefined ? `${min} sampai 100` : `${min} sampai < ${next}`}</span>
                <Input aria-label={`Keterangan ${r.predicate}`} maxLength={100} value={r.description} onChange={(e) => edit(r.key, { description: e.target.value })} />
                <Button variant="ghost" size="icon" aria-label={`Hapus predikat ${r.predicate}`} disabled={rows.length === 1} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><Trash2 /></Button>
              </li>
            );
          })}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2"><Button variant="outline" onClick={() => setRows((r) => [...r, { key: crypto.randomUUID(), predicate: "", min: "", description: "" }])}><Plus /> Tambah predikat</Button><Button type="submit" pending={pending}>Simpan perubahan</Button></div>
      </form>
    </Card>
  );
}
