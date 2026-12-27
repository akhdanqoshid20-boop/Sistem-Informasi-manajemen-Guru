/** Membuat folder paket/sim-guru yang siap diunggah ke hosting Node.js: npm run paket */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const OUT = "paket/sim-guru";
rmSync("paket", { recursive: true, force: true });
execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: {
    ...process.env, PAKET_HOSTING: "1",
    // Nilai contoh, sama dengan CONTOH di hosting/app.js. Nilai asli diisi di server.
    NEXT_PUBLIC_SUPABASE_URL: "https://proyek-anda.supabase.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ISI_KEY_ANDA_NANTI",
  },
});
cpSync(".next/standalone", `${OUT}/server`, { recursive: true, dereference: true });
cpSync(".next/static", `${OUT}/server/.next/static`, { recursive: true });
if (existsSync("public")) cpSync("public", `${OUT}/server/public`, { recursive: true });
for (const f of readdirSync(`${OUT}/server`)) if (f.startsWith(".env")) rmSync(`${OUT}/server/${f}`);
// Pustaka gambar khusus sistem operasi; aplikasi ini tidak memakainya.
for (const d of ["@img", "sharp"]) rmSync(`${OUT}/server/node_modules/${d}`, { recursive: true, force: true });
cpSync("hosting/app.js", `${OUT}/app.js`);
cpSync(".env.example", `${OUT}/konfigurasi.env`);
cpSync("docs/hosting-domain.md", `${OUT}/BACA-DULU.md`);
cpSync("supabase/migrations", `${OUT}/database`, { recursive: true });
writeFileSync(`${OUT}/package.json`, JSON.stringify({ name: "sim-guru", version: "1.0.0", private: true, main: "app.js", scripts: { start: "node app.js" }, engines: { node: ">=20.9" } }, null, 2));
console.log(`\nPaket siap di ${OUT}`);
