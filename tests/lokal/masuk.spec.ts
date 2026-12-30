import { expect, test } from "@playwright/test";
import { sql } from "../integration/helpers";

test("versi komputer: akun pertama menjadi admin, guru lain menunggu, kata sandi diperiksa", async ({ page, browser }) => {
  await page.goto("/siswa");
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("Akun pertama ini menjadi administrator")).toBeVisible();
  // Pilihan masuk tetap terlihat walaupun belum ada akun.
  await page.getByRole("radio", { name: "Masuk" }).check();
  await expect(page.getByLabel("Nama lengkap")).toBeHidden();
  await expect(page.getByText("Pilih Daftar untuk membuat akun pertama")).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pilih-masuk.png` });
  await page.getByRole("radio", { name: "Daftar" }).check();
  await page.getByLabel("Nama lengkap").fill("Bu Ratna");
  await page.getByLabel("Email").fill("Ratna@Sekolah.test");
  await page.getByLabel("Kata sandi").fill("rahasia-123");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/masuk.png` });
  await page.getByRole("button", { name: "Buat akun" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/\/siswa/);
  expect(sql("select role || '/' || status from profiles")).toBe("administrator/aktif");

  const guru = await (await browser.newContext()).newPage();
  await guru.goto("/login");
  await expect(guru.getByRole("radio", { name: "Masuk" })).toBeChecked();
  if (process.env.SHOTS) { await guru.setViewportSize({ width: 390, height: 800 }); await guru.screenshot({ path: `${process.env.SHOTS}/hp-masuk.png` }); }
  await guru.getByLabel("Email").fill("ratna@sekolah.test");
  await guru.getByLabel("Kata sandi").fill("salah-salah");
  await guru.getByRole("button", { name: "Masuk" }).click();
  await expect(guru.getByRole("alert").first()).toContainText("Email atau kata sandi salah");
  await guru.getByRole("radio", { name: "Daftar" }).check();
  await guru.getByLabel("Nama lengkap").fill("Pak Budi");
  await guru.getByLabel("Email").fill("budi@sekolah.test");
  await guru.getByLabel("Kata sandi").fill("rahasia-456");
  await guru.getByRole("button", { name: "Buat akun" }).click();
  await expect(guru).toHaveURL(/\/menunggu/);
  expect(sql("select encrypted_password like 's1:%' and encrypted_password not like '%rahasia%' from auth.users where email = 'budi@sekolah.test'")).toBe("t");

  // Reset lewat Excel: kata sandi dikosongkan, lalu daftar lagi dengan email yang sama. Sesi lama gugur.
  sql("update auth.users set encrypted_password = null where email = 'budi@sekolah.test'");
  await guru.goto("/menunggu");
  await expect(guru).toHaveURL(/\/login/);
});
