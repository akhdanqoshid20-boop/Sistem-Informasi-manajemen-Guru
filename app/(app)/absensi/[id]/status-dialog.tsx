"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import type { Tables } from "@/types/database";
import { cn } from "@/lib/utils";
import { STATUSES, statusOf, type AttendanceStatus } from "@/utils/attendance";
import { formatDateTime } from "@/utils/format";
import { attendanceHistory, setAttendance, type HistoryRow } from "../actions";
import type { Student } from "./session-board";

export function StatusDialog({ student, record, sessionId, closed, timezone, onClose, onSaved }: {
  student: Student; record?: Tables<"attendance_records">; sessionId: string; closed: boolean; timezone: string;
  onClose: () => void; onSaved: (r: Tables<"attendance_records">) => void;
}) {
  const [status, setStatus] = useState<AttendanceStatus>(record?.status ?? "hadir");
  const [note, setNote] = useState(closed ? "" : record?.note ?? "");
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const { pending, run } = useAction();
  const hasRecord = Boolean(record);
  useEffect(() => {
    if (!hasRecord) return;
    let stale = false;
    attendanceHistory(sessionId, student.id).then((r) => { if (!stale && r.ok) setHistory(r.data); }).catch(() => {});
    return () => { stale = true; };
  }, [hasRecord, sessionId, student.id]);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={student.name} description={`NIS ${student.nis}${record ? `. Sekarang ${statusOf(record.status).label}` : ". Belum tercatat"}`}>
      <form onSubmit={(e) => {
        e.preventDefault();
        run(() => setAttendance({ session_id: sessionId, student_id: student.id, status, note }), { success: `${student.name}: ${statusOf(status).label}.`, refresh: false, onSuccess: (r) => { onSaved(r); onClose(); } });
      }}>
        <fieldset><legend className="mb-2 text-sm font-medium">Status kehadiran</legend>
          <div className="grid grid-cols-5 gap-2">
            {STATUSES.map((s) => (
              <label key={s.value} className={cn("flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border py-3 text-xs font-semibold focus-within:outline-2 focus-within:outline-ring", status === s.value ? "border-primary bg-secondary" : "hover:bg-muted")}>
                <input type="radio" name="status" className="sr-only" value={s.value} checked={status === s.value} onChange={() => setStatus(s.value)} />
                <span className="size-3.5 rounded" style={{ background: s.color }} aria-hidden />{s.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field className="mt-4" label={closed ? "Alasan perubahan" : "Catatan"} required={closed} hint={closed ? "Wajib, karena sesi sudah ditutup" : "Opsional, misalnya: surat dokter"}>{(p) => <Input {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />}</Field>
        {history.length > 0 && (
          <details className="mt-4 text-sm"><summary className="font-semibold">Riwayat perubahan ({history.length})</summary>
            <ul className="mt-2 space-y-2 border-l-2 pl-4">{history.map((h) => <li key={h.id}><span className="font-medium">{h.old_status ? `${statusOf(h.old_status).label} menjadi ${statusOf(h.new_status).label}` : statusOf(h.new_status).label}</span><span className="block text-xs text-muted-foreground">{h.by}, {formatDateTime(h.created_at, timezone)}{h.note && `. ${h.note}`}</span></li>)}</ul>
          </details>
        )}
        <DialogFooter><Button variant="outline" onClick={onClose}>Batal</Button><Button type="submit" pending={pending}>Simpan</Button></DialogFooter>
      </form>
    </Dialog>
  );
}
