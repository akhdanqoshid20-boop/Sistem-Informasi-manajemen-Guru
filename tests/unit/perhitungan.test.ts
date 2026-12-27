import { describe, expect, it } from "vitest";
import { toUserMessage, UserError } from "@/lib/errors";
import { safeNext } from "@/lib/utils";
import { sumRows, type ReportRow } from "@/utils/attendance";
import { safeCell, toCsv } from "@/utils/csv";
import { formatTime, monthRange, weekRange } from "@/utils/format";
import { distribution, gradeStats, predicateFor, ranks, weightedScore } from "@/utils/grades";
import { normalizeDate, parseStudentRows, studentSchema } from "@/utils/student-import";

describe("nilai", () => {
  const w = [20, 10, 20, 20, 30];
  it("menghitung contoh rumus: 80, 90, 70, 85, 95 menjadi 84,5", () => {
    expect(weightedScore([80, 90, 70, 85, 95].map((score, i) => ({ score, weight: w[i] })))).toEqual({ final: 84.5, provisional: 84.5 });
  });
  it("nilai akhir kosong selama belum lengkap, nilai 0 tetap dihitung", () => {
    expect(weightedScore([{ score: 60, weight: 20 }, { score: 90, weight: 10 }, { score: null, weight: 70 }])).toEqual({ final: null, provisional: 70 });
    expect(weightedScore([{ score: 0, weight: 50 }, { score: 100, weight: 50 }]).final).toBe(50);
    expect(weightedScore([])).toEqual({ final: null, provisional: null });
  });
  it("tidak meleset karena pecahan biner", () => {
    expect(weightedScore([{ score: 70.1, weight: 33.33 }, { score: 80.2, weight: 33.33 }, { score: 90.3, weight: 33.34 }]).final).toBe(80.2);
  });
  it("predikat memakai batas bawah", () => {
    const p = [{ predicate: "D", min_score: 0, description: "" }, { predicate: "A", min_score: 90, description: "" }, { predicate: "B", min_score: 80, description: "" }];
    expect([90, 89.99, 80, 0].map((s) => predicateFor(s, p)?.predicate)).toEqual(["A", "B", "B", "D"]);
    expect(predicateFor(null, p)).toBeNull();
  });
  it("peringkat seri, statistik, dan distribusi", () => {
    expect(ranks([80, 90, null, 90, 70])).toEqual([3, 1, null, 1, 4]);
    expect(gradeStats([80, null, 90])).toEqual({ average: 85, highest: 90, lowest: 80, count: 2 });
    expect(distribution([49.9, 50, 79.99, 80, 100, null]).map((d) => d.jumlah)).toEqual([1, 1, 0, 1, 1, 1]);
  });
});

describe("kehadiran", () => {
  const row = { hadir: 8, terlambat: 1, izin: 1, sakit: 0, alpa: 0, total: 10 } as ReportRow;
  it("persentase mengikuti pengaturan terlambat", () => {
    expect(sumRows([row], true).persentase).toBe(90);
    expect(sumRows([row], false).persentase).toBe(80);
    expect(sumRows([], true).persentase).toBeNull();
  });
  it("rentang minggu dan bulan", () => {
    expect(weekRange("2026-12-27")).toEqual(["2026-12-21", "2026-12-27"]);
    expect(monthRange("2028-02")).toEqual(["2028-02-01", "2028-02-29"]);
    expect(formatTime("2026-12-27T17:05:00Z", "Asia/Jakarta")).toBe("00:05");
  });
});

describe("impor dan ekspor", () => {
  it("membaca judul kolom bebas urutan, tanggal Indonesia, dan melaporkan kesalahan", () => {
    const { rows } = parseStudentRows([["Daftar siswa"], ["Nama Lengkap", "NIS", "L/P", "Tgl Lahir", "Kelas"], ["Andi", 1001, "Laki-laki", "17/5/2010", "X-A"], ["", "", "", "", ""], ["Bela", 1001, "P", "", ""], ["Cici", 1002, "X", "", ""], ["Dodi", 1003, "L", "31/02/2010", ""]]);
    expect(rows[0]).toMatchObject({ row: 3, class_name: "X-A", error: undefined, data: { nis: "1001", gender: "L", birth_date: "2010-05-17" } });
    expect(rows[1].error).toContain("lebih dari sekali");
    expect(rows[2].error).toContain("Jenis kelamin");
    expect(rows[3].error).toContain("Tanggal lahir");
    expect(parseStudentRows([["A", "B"]]).error).toBeTruthy();
  });
  it("menolak tanggal mustahil dan menerima yang kosong", () => {
    expect(normalizeDate("1-2-2011")).toBe("2011-02-01");
    expect(studentSchema.safeParse({ nis: "1", full_name: "A", gender: "L", birth_date: "2010-13-40" }).success).toBe(false);
    expect(studentSchema.safeParse({ nis: "1", full_name: "A", gender: "L" }).success).toBe(true);
  });
  it("menetralkan rumus Excel tapi membiarkan angka dan telepon", () => {
    expect(safeCell("=HYPERLINK(\"x\")")).toBe("'=HYPERLINK(\"x\")");
    expect(safeCell("+62 812-3456")).toBe("+62 812-3456");
    expect(toCsv([["a,b", 'c"d']])).toBe('\uFEFF"a,b","c""d"');
  });
});

describe("keamanan ringan", () => {
  it("?next= hanya menerima path internal", () => {
    expect(["/siswa?hal=2", "//jahat.com", "https://jahat.com", "/\\jahat.com", null].map((x) => safeNext(x))).toEqual(["/siswa?hal=2", "/dashboard", "/dashboard", "/dashboard", "/dashboard"]);
  });
  it("pesan teknis database tidak bocor ke pengguna", () => {
    expect(toUserMessage({ code: "23505", message: 'duplicate key value violates unique constraint "x"' })).not.toContain("constraint");
    expect(toUserMessage({ code: "22023", message: "Total bobot harus tepat 100%." })).toBe("Total bobot harus tepat 100%.");
    expect(toUserMessage(new Error("connect ECONNREFUSED"))).not.toContain("ECONN");
    expect(toUserMessage(new UserError("Halo"))).toBe("Halo");
  });
});
