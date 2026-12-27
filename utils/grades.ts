import type { Enums } from "@/types/database";

export type GradeCategory = Enums<"grade_category">;
export const CATEGORIES: { value: GradeCategory; label: string }[] = [
  { value: "tugas", label: "Tugas" },
  { value: "kuis", label: "Kuis" },
  { value: "praktik", label: "Praktik" },
  { value: "ulangan_harian", label: "Ulangan harian" },
  { value: "uts", label: "UTS" },
  { value: "uas", label: "UAS" },
];
export const categoryLabel = (c: GradeCategory) => CATEGORIES.find((x) => x.value === c)!.label;

export type Predicate = { predicate: string; min_score: number; description: string };
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Pratinjau langsung di layar. Angka resmi berasal dari view final_grades dengan rumus yang sama. */
export function weightedScore(items: { weight: number; score: number | null }[]) {
  const filled = items.filter((i): i is { weight: number; score: number } => i.score !== null);
  if (!filled.length) return { final: null, provisional: null };
  // Bobot dan nilai paling banyak dua desimal, jadi dihitung sebagai bilangan bulat supaya tepat.
  const sum = filled.reduce((a, i) => a + Math.round(i.score * 100) * Math.round(i.weight * 100), 0) / 10000;
  const weights = filled.reduce((a, i) => a + Math.round(i.weight * 100), 0) / 100;
  return { final: filled.length === items.length ? round2(sum / 100) : null, provisional: round2(sum / weights) };
}

export function predicateFor(score: number | null, settings: Predicate[]): Predicate | null {
  if (score === null) return null;
  return [...settings].sort((a, b) => b.min_score - a.min_score).find((s) => score >= s.min_score) ?? null;
}

export function gradeStats(scores: (number | null)[]) {
  const s = scores.filter((n): n is number => n !== null);
  if (!s.length) return { average: null, highest: null, lowest: null, count: 0 };
  return { average: round2(s.reduce((a, b) => a + b, 0) / s.length), highest: Math.max(...s), lowest: Math.min(...s), count: s.length };
}

/** Peringkat standar: nilai sama berbagi peringkat (1, 2, 2, 4). */
export function ranks(scores: (number | null)[]): (number | null)[] {
  const sorted = scores.filter((n): n is number => n !== null).sort((a, b) => b - a);
  return scores.map((s) => (s === null ? null : sorted.indexOf(s) + 1));
}

export function distribution(scores: (number | null)[]) {
  const bins = [[0, 50], [50, 60], [60, 70], [70, 80], [80, 90], [90, 101]];
  return bins.map(([lo, hi]) => ({
    label: hi === 101 ? "90–100" : lo === 0 ? "< 50" : `${lo}–<${hi}`,
    jumlah: scores.filter((s) => s !== null && s >= lo && s < hi).length,
  }));
}
