import { NextResponse, type NextRequest } from "next/server";
import { requireProfile } from "@/lib/auth";
import { getPeriod, getSchool, str, uuid } from "@/services/reference";
import { listStudents } from "@/services/students";
import type { ExportData } from "@/utils/export";
import { IMPORT_COLUMNS } from "@/utils/student-import";

export async function GET(request: NextRequest) {
  await requireProfile();
  const p = Object.fromEntries(request.nextUrl.searchParams);
  const [{ year }, school] = await Promise.all([getPeriod(p), getSchool()]);
  if (!year) return NextResponse.json({ error: "Belum ada tahun ajaran." }, { status: 404 });
  const { rows } = await listStudents({
    yearId: year.id, q: str(p, "q"), gradeId: uuid(p, "tingkatan"), classId: uuid(p, "kelas"), unassigned: str(p, "kelas") === "tanpa", status: str(p, "status"),
  });
  const body: ExportData = {
    filename: `data-siswa-${year.name.replace("/", "-")}`, title: "Data Siswa", school: { name: school.name }, columns: IMPORT_COLUMNS,
    rows: rows.map((s) => [s.nis, s.nisn, s.full_name, s.gender, s.birth_place, s.birth_date, s.address, s.phone, s.email, s.class_name, s.status]),
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
