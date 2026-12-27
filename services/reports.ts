import "server-only";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { AttendanceStatus, ReportRow } from "@/utils/attendance";

export type ReportGroup = "siswa" | "hari" | "minggu" | "bulan" | "semester" | "kelas";
export type ReportFilter = {
  year?: string; semester?: string; from?: string; to?: string; grade?: string; classId?: string;
  subject?: string; student?: string; sessionName?: string;
};

export async function attendanceReport(group: ReportGroup, f: ReportFilter): Promise<ReportRow[]> {
  const db = await createClient();
  return unwrap(await db.rpc("attendance_report", {
    p_group: group, p_year: f.year, p_semester: f.semester, p_from: f.from, p_to: f.to, p_grade: f.grade,
    p_class: f.classId, p_subject: f.subject, p_student: f.student, p_session_name: f.sessionName,
  })) as unknown as ReportRow[];
}

export type DashboardSummary = {
  date: string; students: number; teachers: number; classes: number; subjects: number;
  today: Record<AttendanceStatus, number>;
  open_sessions: number; without_qr: number; without_class: number; pending_accounts: number;
  grade_average: number | null; grade_complete: number; grade_expected: number; below_passing: number;
  grade_trend: { month: string; average: number; count: number }[];
  recent: { id: string; recorded_at: string; status: AttendanceStatus; full_name: string; class_name: string; session_name: string }[];
};

export async function dashboardSummary(f: { semester: string; grade?: string; classId?: string; date: string }): Promise<DashboardSummary> {
  const db = await createClient();
  return unwrap(await db.rpc("dashboard_summary", {
    p_semester: f.semester, p_grade: f.grade, p_class: f.classId, p_date: f.date,
  })) as unknown as DashboardSummary;
}
