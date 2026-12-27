import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SIM GURU", template: "%s | SIM GURU" },
  description: "Sistem Informasi Manajemen Guru: absensi QR, data siswa, dan pengolahan nilai.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#14305c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full">
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: "inherit" } }} />
      </body>
    </html>
  );
}
