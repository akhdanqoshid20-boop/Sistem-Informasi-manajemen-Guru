import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const p = "tests/e2e/alur-lengkap.spec.ts"; let s = readFileSync(p, "utf8");
s = s.replace(/(await admin\.goto\("\/siswa\/impor"\);)/, `$1
  admin.on("console", (m) => console.log("KONSOL", m.text()));
  admin.on("request", (r) => console.log("MINTA", r.method(), r.url().slice(0, 120))); admin.on("requestfailed", (r) => console.log("GAGAL", r.url().slice(0, 120), r.failure()?.errorText));
  admin.on("framenavigated", (f) => console.log("PINDAH", f.url()));
  await admin.evaluate(() => { document.addEventListener("change", (e) => { const i = e.target as HTMLInputElement, f = i.files?.[0]; console.log("change", f?.name, f?.size, Object.keys(i).join()); f?.arrayBuffer().then((x) => console.log("terbaca", x.byteLength), (x) => console.log("tak terbaca", x.name, x.message)); }, true); new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { const t = (n.textContent ?? "").slice(0, 160); if (t) console.log("MUNCUL", t); }))).observe(document.body, { childList: true, subtree: true }); });`);
writeFileSync(p, s);
spawnSync("node", ["tests/lokal/e2e.mjs", "alur"], { stdio: "inherit" });
