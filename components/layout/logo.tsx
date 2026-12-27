/** Kode QR yang sudut terakhirnya menjadi tanda centang: siswa dipindai, siswa hadir. */
export function LogoMark({ className = "size-9", light }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill={light ? "#fff" : "#14305c"} />
      <path d="M7 7h7v7H7zM18 7h7v7h-7zM7 18h7v7H7z" fill="none" stroke={light ? "#14305c" : "#fff"} strokeWidth="2.5" />
      <path d="m17.5 21.500 3 3 5.500-6" fill="none" stroke={light ? "#059669" : "#34d399"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
