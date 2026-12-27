"use client";

import { Camera, CameraOff, Check, CircleAlert, CircleCheck, CircleX, Lock, LockOpen, ScanQrCode, Search, Trash2, Wifi, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmButton } from "@/components/shared/confirm";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import { useScanner } from "@/hooks/use-scanner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";
import { STATUSES, statusOf } from "@/utils/attendance";
import { beep, unlockSound } from "@/utils/beep";
import { formatDate, formatTime } from "@/utils/format";
import { closeSession, deleteSession, reopenSession, scanQr, type ScanCode, type ScanResult } from "../actions";
import { StatusDialog } from "./status-dialog";

type RecordRow = Tables<"attendance_records">;
export type Student = { id: string; name: string; nis: string };
type Session = { id: string; name: string; date: string; open: boolean; isToday: boolean; lateAfter: string | null; confirm: boolean; className: string; subject: string | null };
type Feedback = { tone: "ok" | "warn" | "bad"; title: string; detail?: string };

const MESSAGES: Record<Exclude<ScanCode, "berhasil" | "perlu_konfirmasi">, Feedback> = {
  sudah_absen: { tone: "warn", title: "Sudah tercatat" },
  bukan_kelas_ini: { tone: "bad", title: "Bukan siswa kelas ini" },
  qr_tidak_dikenal: { tone: "bad", title: "QR tidak dikenal", detail: "Kartu mungkin sudah diganti." },
  sesi_ditutup: { tone: "bad", title: "Sesi sudah ditutup" },
  bukan_hari_ini: { tone: "bad", title: "Scan hanya untuk hari ini", detail: "Isi manual untuk tanggal yang sudah lewat." },
};
const FEEDBACK_STYLE = { ok: "bg-accent-ink", warn: "bg-warning-ink", bad: "bg-danger-ink" };
const FEEDBACK_ICON = { ok: CircleCheck, warn: CircleAlert, bad: CircleX };
/** QR yang masih di depan kamera tidak dikirim berulang. */
const REPEAT_MS = 4000;

export function SessionBoard({ session, students, initial, timezone, canManage, isAdmin }: {
  session: Session; students: Student[]; initial: RecordRow[]; timezone: string; canManage: boolean; isAdmin: boolean;
}) {
  const router = useRouter();
  const [records, setRecords] = useState(() => new Map(initial.map((r) => [r.student_id, r])));
  const [seen, setSeen] = useState(initial);
  // Data segar dari server menggantikan salinan lokal.
  if (seen !== initial) { setSeen(initial); setRecords(new Map(initial.map((r) => [r.student_id, r]))); }

  const [live, setLive] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [asking, setAsking] = useState<{ token: string; student: NonNullable<ScanResult["student"]> } | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<string>("");
  const busy = useRef(false);
  const recent = useRef(new Map<string, number>());
  const names = useMemo(() => new Map(students.map((s) => [s.id, s.name])), [students]);

  const put = useCallback((r: RecordRow) => setRecords((m) => new Map(m).set(r.student_id, r)), []);

  // Perubahan dari perangkat guru lain masuk lewat Realtime; RLS menyaring penerimanya.
  useEffect(() => {
    const db = createClient();
    const channel = db.channel(`sesi-${session.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "attendance_records", filter: `session_id=eq.${session.id}` }, (p) => {
        if (p.eventType === "DELETE") router.refresh(); else put(p.new as RecordRow);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "attendance_sessions", filter: `id=eq.${session.id}` }, () => router.refresh())
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    return () => { void db.removeChannel(channel); };
  }, [session.id, put, router]);

  const submit = useCallback(async (token: string, confirmed = false) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await scanQr(session.id, token, confirmed);
      if (!r.ok) { setFeedback({ tone: "bad", title: "Gagal mencatat", detail: r.error }); beep("bad"); return; }
      const { code, student, status, recorded_at } = r.data;
      if (code === "perlu_konfirmasi" && student) { setAsking({ token, student }); beep("ok"); return; }
      if (code === "berhasil" && student && status && recorded_at) {
        put({ id: `scan-${student.id}`, session_id: session.id, student_id: student.id, status, recorded_at, method: "qr", note: null, recorded_by: null, created_at: recorded_at, updated_at: recorded_at });
        setFeedback({ tone: status === "terlambat" ? "warn" : "ok", title: student.full_name, detail: `NIS ${student.nis}. ${statusOf(status).label}, ${formatTime(recorded_at, timezone)}` });
        beep("ok");
        return;
      }
      const m = MESSAGES[code as keyof typeof MESSAGES];
      setFeedback(student && status ? { ...m, title: student.full_name, detail: `Sudah tercatat ${statusOf(status).label}${recorded_at ? ` pukul ${formatTime(recorded_at, timezone)}` : ""}` } : m);
      beep(m.tone);
      if (code === "sesi_ditutup") router.refresh();
    } catch {
      recent.current.delete(token);
      setFeedback({ tone: "bad", title: "Tidak ada koneksi", detail: "Absensi ini belum tersimpan. Scan ulang setelah internet kembali." });
      beep("bad");
    } finally { busy.current = false; }
  }, [session.id, timezone, put, router]);

  const askingRef = useRef(false);
  useEffect(() => { askingRef.current = asking !== null; }, [asking]);
  const onScan = useCallback((text: string) => {
    const now = Date.now();
    if (busy.current || askingRef.current || now - (recent.current.get(text) ?? 0) < REPEAT_MS) return;
    recent.current.set(text, now);
    void submit(text);
  }, [submit]);
  const { state, error, cameras, cameraId, start, stop } = useScanner("kamera-absensi", onScan);

  const canScan = canManage && session.open && session.isToday;
  useEffect(() => { if (!canScan) void stop(); }, [canScan, stop]);

  const counts = STATUSES.map((s) => ({ ...s, n: students.filter((x) => records.get(x.id)?.status === s.value).length }));
  const present = counts[0].n + counts[1].n;
  const missing = students.filter((s) => !records.has(s.id)).length;
  const q = query.trim().toLowerCase();
  const visible = students.filter((s) => (!q || s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)) && (!only || (only === "belum" ? !records.has(s.id) : records.get(s.id)?.status === only)));
  const FeedbackIcon = feedback && FEEDBACK_ICON[feedback.tone];

  return (
    <>
      <PageHeader
        title={<>Kelas {session.className} <Badge tone={session.open ? "green" : "neutral"} className="align-middle">{session.open ? "Dibuka" : "Ditutup"}</Badge></>}
        description={`${session.subject ?? "Absensi harian"}, ${session.name}. ${formatDate(session.date, "day")}.${session.lateAfter ? ` Terlambat setelah ${formatTime(session.lateAfter, timezone)}.` : ""}`}
        actions={canManage && <>
          {(isAdmin || records.size === 0) && <ConfirmButton title="Hapus sesi ini?" description={records.size ? `${records.size} catatan kehadiran di dalamnya ikut terhapus permanen.` : "Sesi ini belum berisi catatan kehadiran."} confirmLabel="Hapus sesi" success="Sesi dihapus."
            onConfirm={() => deleteSession(session.id)} onDone={() => router.push("/absensi")} trigger={(o) => <Button variant="dangerGhost" onClick={o}><Trash2 /> Hapus</Button>} />}
          {session.open ? <CloseButton sessionId={session.id} missing={missing} /> : <ConfirmButton tone="default" title="Buka lagi sesi ini?" description="Siswa yang ditandai Alpa otomatis kembali menjadi belum tercatat." confirmLabel="Buka sesi" success="Sesi dibuka lagi."
            onConfirm={() => reopenSession(session.id)} trigger={(o) => <Button variant="outline" onClick={o}><LockOpen /> Buka lagi</Button>} />}
        </>}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[23rem_minmax(0,1fr)]">
        <div className="space-y-4 lg:sticky lg:top-20">
          {canScan ? (
            <section aria-label="Pemindai QR" className="overflow-hidden rounded-xl bg-navy-deep text-white">
              <div className="relative">
                <div id="kamera-absensi" className={cn("min-h-64 w-full [&_video]:!w-full", state !== "aktif" && "[&>*]:hidden")} />
                {state !== "aktif" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                    {state === "gagal" ? <><CameraOff className="size-8 text-navy-soft" aria-hidden /><p role="alert" className="text-sm">{error}</p></> : <ScanQrCode className="size-10 text-navy-soft" aria-hidden />}
                    <Button variant="accent" size="lg" className="bg-accent hover:bg-accent-ink" pending={state === "menyalakan"} onClick={() => { unlockSound(); void start(); }}>{state !== "menyalakan" && <Camera />} {state === "gagal" ? "Coba lagi" : "Nyalakan kamera"}</Button>
                  </div>
                )}
              </div>
              <div role="status" aria-live="assertive" className={cn("flex min-h-20 items-center gap-3 px-5 py-4", feedback ? FEEDBACK_STYLE[feedback.tone] : "")}>
                {feedback && FeedbackIcon ? <><FeedbackIcon className="size-7 shrink-0" aria-hidden /><div className="min-w-0"><p className="truncate text-lg font-bold leading-tight">{feedback.title}</p>{feedback.detail && <p className="text-sm text-white/85">{feedback.detail}</p>}</div></>
                  : <p className="text-sm text-navy-soft">Arahkan QR di kartu siswa ke kotak di tengah. Pastikan yang memegang kartu adalah pemiliknya.</p>}
              </div>
              {state === "aktif" && (
                <div className="flex items-center gap-2 p-3">
                  {cameras.length > 1 && <Select aria-label="Pilih kamera" className="min-w-0 flex-1" value={cameraId} onChange={(e) => void start(e.target.value)}>{cameras.map((c, i) => <option key={c.id} value={c.id}>{c.label || `Kamera ${i + 1}`}</option>)}</Select>}
                  <Button variant="ghost" className="ml-auto text-white hover:bg-white/10" onClick={() => void stop()}><CameraOff /> Matikan</Button>
                </div>
              )}
            </section>
          ) : (
            <Card className="p-5 text-sm text-muted-foreground">
              <h2 className="mb-1 font-bold text-foreground">Kamera tidak tersedia</h2>
              {!canManage ? "Anda bisa melihat sesi ini, tapi hanya pengampu, wali kelas, atau administrator yang bisa mengisinya."
                : !session.open ? "Sesi sudah ditutup. Status masih bisa dikoreksi dengan alasan, atau buka lagi sesinya."
                : "Scan hanya berlaku untuk tanggal hari ini. Untuk tanggal yang sudah lewat, tekan nama siswa dan isi manual."}
            </Card>
          )}
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            {live ? <><Wifi className="size-3.5 text-accent" aria-hidden /> Tersambung langsung, perubahan dari perangkat lain muncul otomatis.</> : <><WifiOff className="size-3.5" aria-hidden /> Menyambungkan pembaruan langsung…</>}
          </p>
        </div>

        <Card>
          <div className="grid grid-cols-2 border-b">
            <div className="px-5 py-4"><p className="text-sm text-muted-foreground">Sudah hadir</p><p className="tabular text-3xl font-extrabold text-accent-ink" data-testid="hadir">{present}<span className="text-base font-semibold text-muted-foreground"> / {students.length}</span></p></div>
            <div className="border-l px-5 py-4"><p className="text-sm text-muted-foreground">Belum tercatat</p><p className="tabular text-3xl font-extrabold" data-testid="belum">{missing}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 px-5 py-4">
            {[{ value: "belum", label: "Belum", n: missing }, ...counts].map((s) => (
              <button key={s.value} type="button" aria-pressed={only === s.value} onClick={() => setOnly(only === s.value ? "" : s.value)}
                className={cn("flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium", only === s.value ? "border-primary bg-primary text-white" : "hover:bg-muted")}>
                {"color" in s && <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />}{s.label} <span className="tabular font-bold">{s.n}</span>
              </button>
            ))}
            <span className="relative ml-auto w-full sm:w-52"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden /><Input type="search" className="h-9 pl-9" placeholder="Cari nama atau NIS" aria-label="Cari siswa" value={query} onChange={(e) => setQuery(e.target.value)} /></span>
          </div>
          {!students.length ? <EmptyState title="Kelas ini belum punya siswa aktif" /> : !visible.length ? <EmptyState title="Tidak ada siswa yang cocok" /> : (
            <ul className="grid gap-2 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((s) => {
                const r = records.get(s.id), st = r && statusOf(r.status);
                return (
                  <li key={s.id}>
                    <button type="button" disabled={!canManage} onClick={() => setEditing(s)}
                      className={cn("flex w-full items-center gap-3 rounded-lg border p-2.5 text-left enabled:hover:border-sky", !r && "border-dashed border-input")}>
                      <span className="grid size-9 shrink-0 place-items-center rounded-md text-sm font-extrabold" style={st ? { background: st.color, color: st.value === "terlambat" || st.value === "izin" ? "#14233f" : "#fff" } : { background: "#edf1f7", color: "#56657f" }} aria-hidden>{st ? st.short : "–"}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{s.name}</span><span className="tabular block truncate text-xs text-muted-foreground">{s.nis}{r && <>, {st!.label}{r.method !== "otomatis" && ` ${formatTime(r.recorded_at, timezone)}`}</>}{!r && ", belum tercatat"}</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Dialog open={asking !== null} onOpenChange={(o) => { if (!o) setAsking(null); }} title="Apakah ini siswanya?" description="Cocokkan dengan orang yang memegang kartu.">
        {asking && (
          <>
            <div className="rounded-xl bg-muted p-5 text-center"><p className="text-2xl font-extrabold">{asking.student.full_name}</p><p className="mt-1 text-muted-foreground">NIS {asking.student.nis}, kelas {session.className}</p></div>
            <DialogFooter>
              <Button variant="outline" size="lg" onClick={() => { setAsking(null); setFeedback({ tone: "warn", title: "Scan dibatalkan", detail: "Tidak ada yang dicatat." }); }}>Bukan</Button>
              <Button variant="accent" size="lg" autoFocus onClick={() => { const t = asking.token; setAsking(null); void submit(t, true); }}><Check /> Benar, catat</Button>
            </DialogFooter>
          </>
        )}
      </Dialog>
      {editing && <StatusDialog key={editing.id} student={editing} record={records.get(editing.id)} sessionId={session.id} closed={!session.open} timezone={timezone} onClose={() => setEditing(null)}
        onSaved={(r) => { put(r); setFeedback({ tone: "ok", title: names.get(r.student_id) ?? "", detail: `${statusOf(r.status).label}, diisi manual` }); }} />}
    </>
  );
}

function CloseButton({ sessionId, missing }: { sessionId: string; missing: number }) {
  const [open, setOpen] = useState(false);
  const [mark, setMark] = useState(true);
  const { pending, run } = useAction();
  return (
    <>
      <Button onClick={() => setOpen(true)}><Lock /> Tutup sesi</Button>
      <Dialog open={open} onOpenChange={setOpen} title="Tutup sesi absensi?" description={missing ? `${missing} siswa belum tercatat.` : "Semua siswa sudah tercatat."}>
        {missing > 0 && <Checkbox checked={mark} onChange={(e) => setMark(e.target.checked)} label={`Tandai ${missing} siswa itu Alpa`} hint="Masih bisa dikoreksi nanti, dengan alasan." />}
        <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
          <Button pending={pending} onClick={() => run(() => closeSession(sessionId, mark), { success: "Sesi ditutup. Rekapnya sudah diperbarui.", onSuccess: () => setOpen(false) })}>Tutup sesi</Button></DialogFooter>
      </Dialog>
    </>
  );
}
