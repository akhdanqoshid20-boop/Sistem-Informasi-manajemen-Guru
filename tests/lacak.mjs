import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import ExcelJS from "exceljs";
const s = spawn(process.execPath, ["tests/lokal/server-uji.mjs", "aplikasi"], { stdio: "inherit" });
for (let i = 0; i < 60; i++) { if (await fetch("http://127.0.0.1:3210/login").then((r) => r.ok).catch(() => false)) break; await new Promise((r) => setTimeout(r, 500)); }
const sql = (q) => fetch("http://127.0.0.1:3299/", { method: "POST", body: q }).then((r) => r.text());
const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage();
p.on("console", (m) => console.log("KONSOL", m.type(), m.text())); p.on("pageerror", (e) => console.log("GALAT", e.message));
await p.goto("http://127.0.0.1:3210/login");
await p.getByLabel("Nama lengkap").fill("Uji"); await p.getByLabel("Email").fill("a@b.test"); await p.getByLabel("Kata sandi").fill("rahasia-123"); await p.getByRole("button", { name: "Buat akun" }).click(); await p.waitForURL(/dashboard/);
await sql("insert into academic_years (name, start_date, end_date, is_active) values ('2000/2099', '2000-01-01', '2099-12-31', true)");
await sql("insert into semesters (academic_year_id, term, start_date, end_date, is_active) select id, 1, '2000-01-01', '2099-06-30', true from academic_years");
const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Siswa"); ws.addRow(["NIS", "Nama Lengkap", "Jenis Kelamin"]); ws.addRow(["1", "Ani", "P"]);
await wb.xlsx.writeFile("siswa.xlsx"); const buffer = Buffer.from(await wb.xlsx.writeBuffer());
p.on("request", (r) => console.log("MINTA", r.url().slice(0, 140))); p.on("requestfinished", (r) => console.log("SELESAI", r.url().slice(0, 140))); p.on("requestfailed", (r) => console.log("GAGAL", r.url().slice(0, 140), r.failure()?.errorText));
for (const [n, isi] of [["path", "siswa.xlsx"], ["memori", { name: "siswa.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer }], ["csv", { name: "a.csv", mimeType: "text/csv", buffer: Buffer.from("NIS,Nama Lengkap,Jenis Kelamin\n1,Ani,P\n") }]]) {
  await p.goto("http://127.0.0.1:3210/siswa/impor"); await p.waitForLoadState("networkidle");
  console.log("=====", n);
  await p.evaluate(() => { const i = document.querySelector("input[type=file]"); console.log("disabled", i.disabled); i.addEventListener("change", (e) => { const f = e.target.files[0]; console.log("change", f?.name, f?.size, f?.type); const t = performance.now(); f?.arrayBuffer().then((x) => console.log("terbaca", x.byteLength, performance.now() - t), (x) => console.log("tak terbaca", x.name, x.message)); }, true); });
  await p.locator("input[type=file]").setInputFiles(isi);
  await p.waitForTimeout(6000);
  console.log("HASIL", (await p.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 700)); console.log("PESAN", await p.locator("[data-sonner-toast]").allInnerTexts());
}
s.kill(); process.exit(0);
