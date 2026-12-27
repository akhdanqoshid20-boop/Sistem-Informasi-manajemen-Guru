"use client";

import { CircleCheck, FileDown, FileUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/form";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { useFilters } from "@/hooks/use-filters";
import { readTable } from "@/utils/read-file";
import { IMPORT_COLUMNS, parseStudentRows, type ImportRow } from "@/utils/student-import";
import { importStudents, type ImportResult } from "../actions";

const CHUNK = 200;

export function ImportWizard({ years, yearId, classNames }: { years: { id: string; name: string }[]; yearId: string; classNames: string[] }) {
  const { set } = useFilters();
  const [file, setFile] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const key = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  const known = new Set(classNames.map(key));
  const checked = rows.map((r) => ({ ...r, error: r.error ?? (r.class_name && !known.has(key(r.class_name)) ? `Kelas "${r.class_name}" belum ada pada tahun ajaran ini.` : undefined) }));
  const valid = checked.filter((r) => !r.error);
  const invalid = checked.filter((r) => r.error);

  async function pick(f: File | undefined) {
    if (!f) return;
    setResult(null); setRows([]);
    try {
      const parsed = parseStudentRows(await readTable(f));
      if (parsed.error) { toast.error(parsed.error); return; }
      setFile(f.name); setRows(parsed.rows);
    } catch (e) { toast.error(e instanceof Error ? e.message : "File tidak bisa dibaca."); }
  }

  async function submit() {
    const sum: ImportResult = { created: 0, updated: 0, errors: [] };
    setProgress(0);
    for (let i = 0; i < valid.length; i += CHUNK) {
      const part = valid.slice(i, i + CHUNK).map(({ row, data, class_name }) => ({ row, data, class_name }));
      const r = await importStudents(yearId, part).catch(() => null);
      if (!r?.ok) {
        // Mengulang aman: NIS yang sudah masuk hanya akan diperbarui.
        toast.error(`${r ? r.error : "Koneksi terputus."} ${sum.created + sum.updated} siswa sudah tersimpan. Tekan Simpan lagi untuk melanjutkan.`);
        setProgress(null);
        return;
      }
      sum.created += r.data.created; sum.updated += r.data.updated; sum.errors.push(...r.data.errors);
      setProgress(Math.min(100, Math.round(((i + CHUNK) / valid.length) * 100)));
    }
    setProgress(null); setRows([]); setResult(sum);
  }

  async function template() {
    const { exportExcel } = await import("@/utils/export");
    await exportExcel({ filename: "template-impor-siswa", title: "", school: { name: "" }, columns: IMPORT_COLUMNS, rows: [] }, true);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Card className="self-start p-5">
        <div className="space-y-5">
          <Field label="Tahun ajaran" hint="Kolom Kelas dicocokkan dengan kelas pada tahun ini">{(p) => (
            <Select {...p} value={yearId} onChange={(e) => set({ tahun: e.target.value })}>
              {!years.length && <option value="">Belum ada tahun ajaran</option>}
              {years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </Select>
          )}</Field>
          <label className={`flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-input px-4 py-8 text-center focus-within:outline-2 focus-within:outline-ring hover:bg-muted ${yearId ? "" : "pointer-events-none opacity-50"}`}>
            <FileUp className="size-7 text-sky" aria-hidden />
            <span className="mt-3 text-sm font-semibold">{file || "Pilih file"}</span>
            <span className="text-xs text-muted-foreground">.xlsx atau .csv, maksimal 5 MB</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" disabled={!yearId} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <Button variant="outline" className="w-full" onClick={template}><FileDown /> Unduh template</Button>
          <p className="text-xs text-muted-foreground">Kolom wajib: NIS, Nama Lengkap, Jenis Kelamin (L/P). Siswa dengan NIS yang sudah ada akan diperbarui, dan kolom yang kosong tidak menghapus data lama.</p>
        </div>
      </Card>

      <Card>
        {result ? (
          <div className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><CircleCheck className="size-5 text-accent" aria-hidden /> Impor selesai</h2>
            <p className="mt-2">{result.created} siswa baru, {result.updated} diperbarui, {result.errors.length} gagal.</p>
            {result.errors.length > 0 && <ul className="mt-4 space-y-1 rounded-lg bg-danger-soft p-4 text-sm text-danger-ink">{result.errors.map((e) => <li key={e.row}>Baris {e.row} (NIS {e.nis || "kosong"}): {e.message}</li>)}</ul>}
            <Button asChild className="mt-5"><Link href="/siswa">Lihat data siswa</Link></Button>
          </div>
        ) : rows.length ? (
          <>
            <CardHeader title={`${valid.length} siap disimpan`} description={invalid.length ? `${invalid.length} baris bermasalah akan dilewati. Perbaiki di file lalu unggah ulang bila perlu.` : "Semua baris lolos pemeriksaan."}
              action={<Button pending={progress !== null} disabled={!valid.length} onClick={submit}>{progress !== null ? `Menyimpan ${progress}%` : `Simpan ${valid.length} siswa`}</Button>} />
            <Table>
              <THead><tr><Th>Baris</Th><Th>NIS</Th><Th>Nama</Th><Th>L/P</Th><Th>Kelas</Th><Th>Pemeriksaan</Th></tr></THead>
              <TBody>
                {[...invalid, ...valid].slice(0, 100).map((r) => (
                  <tr key={r.row}><Td>{r.row}</Td><Td>{r.data.nis}</Td><Td className="font-medium">{r.data.full_name}</Td><Td>{r.data.gender}</Td><Td>{r.class_name || "-"}</Td>
                    <Td>{r.error ? <span className="text-danger">{r.error}</span> : <Badge tone="green">Siap</Badge>}</Td></tr>
                ))}
              </TBody>
            </Table>
            {rows.length > 100 && <p className="border-t px-5 py-3 text-sm text-muted-foreground">Menampilkan 100 dari {rows.length} baris, yang bermasalah lebih dulu.</p>}
          </>
        ) : (
          <div className="p-6">
            <h2 className="font-bold">Contoh isi file</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Baris pertama adalah judul kolom. Urutan kolom bebas.</p>
            <Table className="rounded-lg border"><THead><tr><Th>NIS</Th><Th>Nama Lengkap</Th><Th>Jenis Kelamin</Th><Th>Tanggal Lahir</Th><Th>Kelas</Th></tr></THead>
              <TBody><tr><Td>24001</Td><Td>Nama siswa</Td><Td>L</Td><Td>17/05/2010</Td><Td>{classNames[0] ?? "X-A"}</Td></tr></TBody></Table>
          </div>
        )}
      </Card>
    </div>
  );
}
