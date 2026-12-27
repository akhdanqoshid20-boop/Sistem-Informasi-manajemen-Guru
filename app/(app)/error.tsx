"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { EmptyState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="rounded-xl border bg-card">
      <EmptyState icon={TriangleAlert} title="Halaman ini gagal dimuat" action={<Button onClick={reset}>Muat ulang</Button>}>
        Data tidak berubah. Periksa koneksi internet, lalu muat ulang.{error.digest ? ` Kode: ${error.digest}` : ""}
      </EmptyState>
    </div>
  );
}
