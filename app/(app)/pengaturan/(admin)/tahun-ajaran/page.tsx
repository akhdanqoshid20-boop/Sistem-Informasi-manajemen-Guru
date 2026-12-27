import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { getToday, getYears } from "@/services/reference";
import { formatDate } from "@/utils/format";
import { ActivateButton, YearButton, YearMenu } from "./year-forms";

export const metadata: Metadata = { title: "Tahun ajaran" };

export default async function YearsPage() {
  const [years, today] = await Promise.all([getYears(), getToday()]);
  return (
    <Card className="max-w-4xl">
      <CardHeader title="Tahun ajaran dan semester" description="Semester aktif menjadi pilihan awal di semua halaman." action={<YearButton today={today} />} />
      {!years.length ? <EmptyState icon={CalendarDays} title="Belum ada tahun ajaran">Tambahkan yang pertama. Dua semesternya dibuat otomatis.</EmptyState> : (
        <ul className="divide-y border-t">
          {years.map((y) => (
            <li key={y.id} className="p-5">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{y.name}</h3><p className="text-sm text-muted-foreground">{formatDate(y.start_date)} sampai {formatDate(y.end_date)}</p></div>
                <YearMenu year={{ id: y.id, name: y.name, start: y.start_date, second: y.semesters[1]?.start_date ?? "", end: y.end_date }} today={today} /></div>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {y.semesters.map((s) => (
                  <li key={s.id} className="flex min-h-16 items-center justify-between gap-3 rounded-lg border px-4 py-2.5"><div><p className="font-semibold">Semester {s.name}</p><p className="text-xs text-muted-foreground">{formatDate(s.start_date, "short")} sampai {formatDate(s.end_date, "short")}</p></div>
                    {s.is_active ? <Badge tone="green">Aktif</Badge> : <ActivateButton id={s.id} label={`${s.name} ${y.name}`} />}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
