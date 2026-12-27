import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/states";
import { requireAdmin } from "@/lib/auth";
import { getClasses, getPeriod } from "@/services/reference";
import { ImportWizard } from "./import-wizard";

export const metadata: Metadata = { title: "Impor siswa" };

export default async function ImportPage({ searchParams }: PageProps<"/siswa/impor">) {
  await requireAdmin();
  const { years, year } = await getPeriod(await searchParams);
  const classes = year ? await getClasses(year.id) : [];
  return (
    <>
      <PageHeader title="Impor siswa" description="Unggah Excel atau CSV. Anda bisa memeriksa isinya dulu sebelum disimpan." />
      <ImportWizard years={years.map((y) => ({ id: y.id, name: y.name }))} yearId={year?.id ?? ""} classNames={classes.map((c) => c.name)} />
    </>
  );
}
