import { LogoMark } from "@/components/layout/logo";

/** Ukuran kartu ID standar (85,6 x 54 mm) supaya pas di tempat kartu pelajar. */
export function QrCard({ svg, name, nis, className, school }: { svg: string; name: string; nis: string; className: string; school: string }) {
  return (
    <article className="flex h-[54mm] w-[85.6mm] max-w-full break-inside-avoid flex-col overflow-hidden rounded-[3mm] border border-input bg-white">
      <header className="flex h-[11mm] shrink-0 items-center gap-[2mm] bg-primary px-[4mm] text-white">
        <LogoMark light className="size-[6mm]" /><span className="truncate text-[3mm] font-bold">{school}</span>
      </header>
      <div className="flex min-h-0 flex-1 items-center gap-[4mm] px-[4mm]">
        <div className="size-[34mm] shrink-0 [&>svg]:size-full" role="img" aria-label={`QR ${name}`} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="min-w-0">
          <p className="line-clamp-3 text-[3.8mm] font-extrabold leading-tight">{name}</p>
          <p className="tabular mt-[2mm] text-[3mm]">NIS {nis}</p>
          <p className="text-[3mm]">Kelas {className}</p>
        </div>
      </div>
    </article>
  );
}
