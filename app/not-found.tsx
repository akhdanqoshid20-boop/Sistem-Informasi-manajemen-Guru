import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-extrabold text-primary">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-muted-foreground">Alamatnya mungkin salah ketik atau sudah dipindahkan.</p>
        <Button asChild className="mt-6"><Link href="/dashboard">Ke dashboard</Link></Button>
      </div>
    </main>
  );
}
