import { History } from "lucide-react";
import type { Metadata } from "next";
import { FilterBar } from "@/components/shared/filter-bar";
import { Pagination } from "@/components/shared/pagination";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Badge, type Tone } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { date, getSchool, pageNumber, str } from "@/services/reference";
import { addDays, formatDateTime } from "@/utils/format";

export const metadata: Metadata = { title: "Riwayat aktivitas" };
const SIZE = 30;
const ENTITY: Record<string, string> = {
  schools: "Profil sekolah", profiles: "Akun", account_invitations: "Pendaftaran akun", academic_years: "Tahun ajaran", semesters: "Semester", education_levels: "Jenjang", grades: "Tingkatan", classes: "Kelas",
  students: "Siswa", student_qr_tokens: "Kartu QR", subjects: "Mata pelajaran", teacher_assignments: "Penugasan guru", attendance_sessions: "Sesi absensi", grade_components: "Komponen nilai", student_grades: "Nilai siswa", grade_settings: "Predikat",
};
const ACTION: Record<string, [string, Tone]> = { tambah: ["Tambah", "green"], ubah: ["Ubah", "sky"], hapus: ["Hapus", "red"] };
const FIELD: Record<string, string> = {
  full_name: "nama", name: "nama", status: "status", role: "peran", score: "nilai", weight: "bobot", class_id: "kelas", is_active: "aktif", nis: "NIS", nisn: "NISN", address: "alamat", phone: "telepon", passing_grade: "KKM", min_score: "batas nilai",
  birth_date: "tanggal lahir", birth_place: "tempat lahir", gender: "jenis kelamin", homeroom_teacher_id: "wali kelas", closed_at: "waktu tutup", closed_by: "penutup", revoked_at: "masa berlaku", assessed_on: "tanggal penilaian", start_date: "tanggal mulai", end_date: "tanggal selesai",
};
const UUIDISH = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;
const val = (v: unknown) => (v === null || v === "" ? "kosong" : v === true ? "ya" : v === false ? "tidak" : String(v));

/** Hanya nilai yang bisa dibaca orang; perubahan berupa id cukup disebut nama kolomnya. */
function describe(changes: unknown) {
  if (!changes || typeof changes !== "object") return "";
  return Object.entries(changes as Record<string, unknown>).slice(0, 4).map(([k, v]) => {
    const label = FIELD[k] ?? k.replace(/_/g, " ");
    if (!Array.isArray(v)) return "";
    return v.some((x) => typeof x === "string" && (UUIDISH.test(x) || /T\d{2}:/.test(x))) ? `${label} diubah` : `${label}: ${val(v[0])} menjadi ${val(v[1])}`;
  }).filter(Boolean).join("; ");
}

export default async function ActivityPage({ searchParams }: PageProps<"/aktivitas">) {
  const params = await searchParams;
  const [profile, school] = await Promise.all([requireProfile(), getSchool()]);
  const page = pageNumber(params), entity = str(params, "jenis"), day = date(params, "tanggal");
  const db = await createClient();
  let q = db.from("audit_logs").select("*, actor:profiles(full_name)", { count: "exact" }).order("created_at", { ascending: false }).order("id").range((page - 1) * SIZE, page * SIZE - 1);
  if (entity in ENTITY) q = q.eq("entity", entity);
  if (day) {
    const offset = { "Asia/Jakarta": "+07:00", "Asia/Makassar": "+08:00", "Asia/Jayapura": "+09:00" }[school.timezone] ?? "+07:00";
    q = q.gte("created_at", `${day}T00:00:00${offset}`).lt("created_at", `${addDays(day, 1)}T00:00:00${offset}`);
  }
  const res = await q;
  const rows = res.error?.code === "PGRST103" ? [] : unwrap(res);
  return (
    <>
      <PageHeader title="Riwayat aktivitas" description={profile.role === "administrator" ? "Siapa mengubah apa, dan kapan. Catatan ini tidak bisa diedit." : "Perubahan yang Anda lakukan sendiri. Catatan ini tidak bisa diedit."} />
      <FilterBar filters={[{ type: "select", name: "jenis", label: "Jenis data", all: "Semua", options: Object.entries(ENTITY).map(([value, label]) => ({ value, label })) }, { type: "date", name: "tanggal", label: "Tanggal" }]} />
      <Card>
        {rows.length ? (
          <>
            <Table><THead><tr><Th>Waktu</Th><Th>Pelaku</Th><Th>Tindakan</Th><Th>Data</Th><Th>Rincian</Th></tr></THead>
              <TBody>{rows.map((r) => (
                <tr key={r.id}><Td className="whitespace-nowrap">{formatDateTime(r.created_at, school.timezone)}</Td><Td className="font-medium">{r.actor?.full_name ?? "Sistem"}</Td><Td><Badge tone={ACTION[r.action][1]}>{ACTION[r.action][0]}</Badge></Td>
                  <Td><span className="font-semibold">{ENTITY[r.entity] ?? r.entity}</span>{r.label && !UUIDISH.test(r.label) && <span className="block text-muted-foreground">{r.label}</span>}</Td><Td className="min-w-52 max-w-md break-words text-muted-foreground">{r.action === "ubah" ? describe(r.changes) : ""}</Td></tr>
              ))}</TBody></Table>
            <Pagination page={page} pageSize={SIZE} total={res.count ?? 0} />
          </>
        ) : <EmptyState icon={History} title="Belum ada aktivitas yang cocok" />}
      </Card>
    </>
  );
}
