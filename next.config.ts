import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Bentuk mandiri yang disalin ke paket Windows (npm run paket).
  output: "standalone",
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // MTeacher hanya jalan di komputer pengguna. Salinan di Vercel tidak punya layanan data, jadi pengunjungnya diantar ke halaman unduhan.
  async redirects() {
    if (!process.env.VERCEL) return [];
    return [{ source: "/:path*", destination: "https://github.com/akhdanqoshid20-boop/Sistem-Informasi-manajemen-Guru/releases/latest", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Kamera hanya untuk halaman aplikasi ini sendiri.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
