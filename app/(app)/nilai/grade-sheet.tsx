"use client";

import { Plus, Save, Settings2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import { formatScore } from "@/utils/format";
import { CATEGORIES, categoryLabel, gradeStats, predicateFor, ranks, weightedScore, type GradeCategory, type Predicate } from "@/utils/grades";
import { saveComponents, saveScores } from "./actions";

type Component = { id: string; category: GradeCategory; name: string; weight: number; assessed_on: string };
type Student = { id: string; name: string; nis: string; scores: Record<string, number> };
type Ids = { class_id: string; subject_id: string; semester_id: string };

/** "87,5" dan "87.5" sama-sama diterima. undefined berarti isian tidak sah. */
function parseScore(text: string): number | null | undefined {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return undefined;
  const n = Number(t);
  return n <= 100 ? n : undefined;
}
const show = (n: number | undefined) => (n === undefined ? "" : String(n).replace(".", ","));
const cell = (student: string, component: string) => `${student}:${component}`;

export function GradeSheet({ ids, title, components, students, predicates, passing, today, query }: {
  ids: Ids; title: string; components: Component[]; students: Student[]; predicates: Predicate[]; passing: number; today: string; query: string;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [ranking, setRanking] = useState(false);
  const { pending, run } = useAction();

  const text = (s: Student, c: Component) => draft[cell(s.id, c.id)] ?? show(s.scores[c.id]);
  const changes = students.flatMap((s) => components.flatMap((c) => {
    const t = draft[cell(s.id, c.id)];
    if (t === undefined) return [];
    const score = parseScore(t);
    return score !== undefined && score === (s.scores[c.id] ?? null) ? [] : [{ component_id: c.id, student_id: s.id, score }];
  }));
  const invalid = changes.filter((c) => c.score === undefined).length;
  const dirty = changes.length > 0;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const rows = students.map((s) => ({ s, ...weightedScore(components.map((c) => ({ weight: c.weight, score: parseScore(text(s, c)) ?? null }))) }));
  const rank = ranks(rows.map((r) => r.final));
  const stats = gradeStats(rows.map((r) => r.final));
  const q = query.toLowerCase();
  const visible = rows.map((r, i) => ({ ...r, rank: rank[i] })).filter(({ s }) => !q || s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q));

  // Enter pindah ke siswa di bawahnya, seperti di spreadsheet.
  function onKey(e: React.KeyboardEvent<HTMLInputElement>, row: number, col: number) {
    const move = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    document.querySelector<HTMLInputElement>(`[data-cell="${row + move}-${col}"]`)?.focus();
  }

  return (
    <Card>
      <CardHeader title={title} description={components.length ? `${components.length} komponen, KKM ${formatScore(passing)}` : undefined}
        action={<ComponentsButton key={components.map((c) => c.id + c.weight + c.name).join()} ids={ids} components={components} filled={new Set(students.flatMap((s) => Object.keys(s.scores)))} today={today} disabled={dirty} />} />
      {!components.length ? <EmptyState icon={Settings2} title="Atur komponen nilai dulu">Misalnya Tugas 20%, Kuis 10%, Praktik 20%, UTS 20%, dan UAS 30%. Totalnya harus 100%.</EmptyState>
        : !students.length ? <EmptyState title="Kelas ini belum punya siswa" /> : (
          <>
            <dl className="grid grid-cols-2 gap-px border-y bg-border text-sm sm:grid-cols-4">
              {[["Rata-rata kelas", formatScore(stats.average)], ["Tertinggi", formatScore(stats.highest)], ["Terendah", formatScore(stats.lowest)], ["Nilai akhir lengkap", `${stats.count} dari ${students.length}`]].map(([k, v]) => (
                <div key={k} className="bg-card px-5 py-3"><dt className="text-muted-foreground">{k}</dt><dd className="tabular text-lg font-bold">{v}</dd></div>
              ))}
            </dl>
            <div className="px-5 py-3"><Checkbox checked={ranking} onChange={(e) => setRanking(e.target.checked)} label="Tampilkan peringkat kelas" /></div>
            <div className="relative max-h-[70vh] overflow-auto border-t">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th scope="col" className="sticky left-0 top-0 z-20 min-w-40 border-b bg-[#f1f4f9] px-5 py-2.5 font-semibold sm:min-w-56">Siswa</th>
                    {components.map((c) => <th key={c.id} scope="col" className="sticky top-0 z-10 min-w-24 border-b bg-[#f1f4f9] px-2 py-2.5 text-center font-semibold" title={categoryLabel(c.category)}><span className="block text-foreground">{c.name}</span><span className="text-xs font-medium">{formatScore(c.weight)}%</span></th>)}
                    <th scope="col" className="sticky top-0 z-10 border-b bg-[#f1f4f9] px-4 py-2.5 text-right font-semibold">Nilai akhir</th>
                    <th scope="col" className="sticky top-0 z-10 border-b bg-[#f1f4f9] px-4 py-2.5 font-semibold">Predikat</th>
                    {ranking && <th scope="col" className="sticky top-0 z-10 border-b bg-[#f1f4f9] px-4 py-2.5 text-right font-semibold">Peringkat</th>}
                  </tr>
                </thead>
                <tbody>
                  {visible.map(({ s, final, provisional, rank }, i) => {
                    const p = predicateFor(final, predicates);
                    return (
                      <tr key={s.id}>
                        <th scope="row" className="sticky left-0 z-10 border-b bg-card px-5 py-1.5 text-left font-semibold"><span className="line-clamp-1">{s.name}</span><span className="text-xs font-normal text-muted-foreground">{s.nis}</span></th>
                        {components.map((c, j) => {
                          const value = text(s, c), bad = parseScore(value) === undefined, k = cell(s.id, c.id);
                          return (
                            <td key={c.id} className="border-b px-1.5 py-1.5 text-center">
                              <Input inputMode="decimal" data-cell={`${i}-${j}`} aria-label={`${c.name}, ${s.name}`} aria-invalid={bad || undefined} title={bad ? "Isi angka 0 sampai 100" : undefined} value={value} maxLength={6} disabled={pending}
                                onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} onFocus={(e) => e.target.select()} onKeyDown={(e) => onKey(e, i, j)}
                                className={cn("mx-auto h-9 w-18 px-1 text-center", k in draft && value !== show(s.scores[c.id]) && !bad && "border-sky bg-secondary")} />
                            </td>
                          );
                        })}
                        <td className="border-b px-4 text-right">{final !== null ? <span className={cn("text-base font-bold", final < passing && "text-danger")}>{formatScore(final)}</span> : <span className="whitespace-nowrap text-xs text-muted-foreground">{provisional === null ? "-" : `Sementara ${formatScore(provisional)}`}</span>}</td>
                        <td className="border-b px-4">{p ? <Badge tone={final! < passing ? "red" : "green"}>{p.predicate}</Badge> : "-"}</td>
                        {ranking && <td className="border-b px-4 text-right font-semibold">{rank ?? "-"}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!visible.length && <EmptyState title="Tidak ada siswa yang cocok" />}
            </div>
            <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-card px-5 py-3">
              <p role="status" className={cn("text-sm", invalid ? "text-danger" : "text-muted-foreground")}>{invalid ? `${invalid} isian tidak sah. Gunakan angka 0 sampai 100.` : dirty ? `${changes.length} nilai belum disimpan` : "Semua nilai tersimpan"}</p>
              <div className="flex gap-2">
                {dirty && <Button variant="ghost" disabled={pending} onClick={() => setDraft({})}>Batalkan</Button>}
                <Button pending={pending} disabled={!dirty || invalid > 0} onClick={() => run(() => saveScores({ ...ids, items: changes }), { success: (n) => `${n} nilai disimpan.`, onSuccess: () => setTimeout(() => setDraft({}), 0) })}>{!pending && <Save />} Simpan nilai</Button>
              </div>
            </div>
          </>
        )}
    </Card>
  );
}

type Draft = { key: string; id: string; category: GradeCategory; name: string; weight: string; assessed_on: string };

function ComponentsButton({ ids, components, filled, today, disabled }: { ids: Ids; components: Component[]; filled: Set<string>; today: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction();
  const start = useMemo<Draft[]>(() => components.length ? components.map((c) => ({ key: c.id, id: c.id, category: c.category, name: c.name, weight: show(c.weight), assessed_on: c.assessed_on }))
    : ([["tugas", 20], ["kuis", 10], ["praktik", 20], ["uts", 20], ["uas", 30]] as const).map(([c, w]) => ({ key: c, id: "", category: c, name: categoryLabel(c), weight: String(w), assessed_on: today })), [components, today]);
  const [items, setItems] = useState(start);
  const weights = items.map((i) => Number(i.weight.replace(",", ".")) || 0);
  const total = Math.round(weights.reduce((a, b) => a + b, 0) * 100) / 100;
  const edit = (k: string, patch: Partial<Draft>) => setItems((x) => x.map((i) => (i.key === k ? { ...i, ...patch } : i)));

  return (
    <>
      <Button variant={components.length ? "outline" : "default"} disabled={disabled} title={disabled ? "Simpan nilai dulu" : undefined} onClick={() => { setItems(start); setOpen(true); }}><Settings2 /> Komponen dan bobot</Button>
      <Dialog open={open} onOpenChange={setOpen} title="Komponen dan bobot nilai" description="Boleh lebih dari satu komponen dalam kategori yang sama, misalnya Tugas 1 dan Tugas 2." className="sm:max-w-3xl">
        <form onSubmit={(e) => { e.preventDefault(); run(() => saveComponents({ ...ids, items: items.map(({ id, category, name, assessed_on }, i) => ({ id, category, name, assessed_on, weight: weights[i] })) }), { success: "Komponen nilai disimpan.", onSuccess: () => setOpen(false) }); }}>
          <ul className="space-y-3">
            {items.map((i, n) => (
              <li key={i.key} className="grid grid-cols-[1fr_5.5rem_2.5rem] gap-2 rounded-lg border p-3 sm:grid-cols-[10rem_1fr_9.5rem_5.5rem_2.5rem] sm:border-0 sm:p-0">
                <Select aria-label={`Kategori komponen ${n + 1}`} className="col-span-3 sm:col-span-1" value={i.category} onChange={(e) => edit(i.key, { category: e.target.value as GradeCategory, ...(CATEGORIES.some((c) => c.label === i.name) ? { name: categoryLabel(e.target.value as GradeCategory) } : {}) })}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
                <Input aria-label={`Nama komponen ${n + 1}`} className="col-span-3 sm:col-span-1" required maxLength={60} value={i.name} onChange={(e) => edit(i.key, { name: e.target.value })} />
                <Input aria-label={`Tanggal penilaian ${n + 1}`} type="date" required value={i.assessed_on} onChange={(e) => edit(i.key, { assessed_on: e.target.value })} />
                <span className="relative"><Input aria-label={`Bobot komponen ${n + 1}, persen`} inputMode="decimal" required className="pr-7 text-right" value={i.weight} onChange={(e) => edit(i.key, { weight: e.target.value })} /><span className="absolute right-3 top-2.5 text-sm text-muted-foreground" aria-hidden>%</span></span>
                <Button variant="ghost" size="icon" aria-label={`Hapus ${i.name || "komponen"}`} disabled={filled.has(i.id)} title={filled.has(i.id) ? "Sudah berisi nilai. Kosongkan nilainya dulu." : undefined} onClick={() => setItems((x) => x.filter((y) => y.key !== i.key))}><Trash2 /></Button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Button variant="outline" size="sm" onClick={() => setItems((x) => [...x, { key: crypto.randomUUID(), id: "", category: "tugas", name: `Tugas ${x.filter((i) => i.category === "tugas").length + 1}`, weight: "", assessed_on: today }])}><Plus /> Tambah komponen</Button>
            <p role="status" className={cn("tabular text-sm font-bold", total === 100 ? "text-accent-ink" : "text-danger")}>Total {formatScore(total)}%{total !== 100 && `, ${total < 100 ? "kurang" : "lebih"} ${formatScore(Math.abs(100 - total))}%`}</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button type="submit" pending={pending} disabled={total !== 100}>Simpan komponen</Button></DialogFooter>
        </form>
      </Dialog>
    </>
  );
}
