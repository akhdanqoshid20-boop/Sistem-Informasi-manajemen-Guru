import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="rounded-xl border bg-card">
      <EmptyState icon={SearchX} title="Data tidak ditemukan" action={<Button asChild><Link href="/dashboard">Ke dashboard</Link></Button>}>
        Mungkin sudah dihapus, atau bukan bagian dari kelas yang ditugaskan kepada Anda.
      </EmptyState>
    </div>
  );
}
