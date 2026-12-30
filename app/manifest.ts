import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MTeacher", short_name: "MTeacher", description: "Absensi QR dan pengolahan nilai untuk guru",
    start_url: "/dashboard", display: "standalone", background_color: "#f5f7fb", theme_color: "#14305c",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
