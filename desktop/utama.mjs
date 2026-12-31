/** Aplikasi MTeacher untuk Windows dan Mac: menjalankan lokal/mulai.mjs di belakang layar dan menampilkannya di jendela sendiri. */
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, systemPreferences } from "electron";

const ALAMAT = "http://127.0.0.1:3210", SINI = path.dirname(fileURLToPath(import.meta.url)), MAC = process.platform === "darwin";
const sistem = app.isPackaged ? path.join(process.resourcesPath, "sistem") : path.join(SINI, "../paket-lokal/MTeacher/sistem");
// Di folder pengguna, bukan Documents, supaya data siswa tidak ikut terunggah OneDrive atau iCloud, dan tidak hilang saat aplikasi diperbarui.
const induk = process.env.MTEACHER_RUMAH ?? path.join(app.getPath("home"), "MTeacher"), folderData = path.join(induk, "Data MTeacher");
const UJI = !!process.env.MTEACHER_RUMAH;
if (UJI) app.setPath("userData", `${induk}-profil`);
// Program pembantu bawaan Electron tidak punya ikon Dock. Tanpa ini, layanan muncul di Dock sebagai "exec".
const pembantu = path.join(path.dirname(process.execPath), "../Frameworks", `${path.basename(process.execPath)} Helper.app`, "Contents/MacOS", `${path.basename(process.execPath)} Helper`);
const node = MAC && existsSync(pembantu) ? pembantu : process.execPath;
let jendela, layanan, hp = false, keluar = false, sibuk = false;

// ---------------------------------------------------------------- Layanan
function mulaiLayanan() {
  return new Promise((beres, gagal) => {
    let catatan = "", siap = false;
    const p = spawn(node, [path.join(sistem, "lokal", "mulai.mjs"), ...(hp ? ["--hp"] : [])], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", MTEACHER_APLIKASI: "1", MTEACHER_DATA: folderData }, stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true,
    });
    for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { catatan = (catatan + d).slice(-4000); if (UJI) process.stdout.write(d); });
    p.on("message", (m) => { if (m === "siap") { siap = true; beres(); } });
    p.on("error", gagal);
    p.on("exit", () => {
      if (layanan === p) layanan = undefined;
      if (!siap) gagal(new Error(catatan.trim() || "Layanan data berhenti."));
      else if (!keluar && !sibuk) { dialog.showErrorBox("MTeacher berhenti", `Layanan data berhenti tiba-tiba. Buka MTeacher lagi.\n\n${catatan.trim().slice(-800)}`); keluar = true; app.quit(); }
    });
    layanan = p;
  });
}
/** Menunggu data selesai ditulis ke Excel. */
function tutupLayanan() {
  const p = layanan;
  if (!p) return Promise.resolve();
  return new Promise((beres) => {
    const paksa = setTimeout(() => p.kill("SIGKILL"), 30000);
    p.once("exit", () => { clearTimeout(paksa); beres(); });
    if (p.connected) p.send("tutup"); else p.kill();
  });
}
async function ulang(tujuan, diantara) {
  if (sibuk) return;
  sibuk = true;
  try { await tutupLayanan(); await diantara?.(); await mulaiLayanan(); await jendela.loadURL(ALAMAT + tujuan); }
  catch (e) { gagalMulai(e); }
  finally { sibuk = false; }
}
function gagalMulai(e) { if (UJI) console.error(e); dialog.showErrorBox("MTeacher belum bisa dibuka", e.message); keluar = true; app.quit(); }

async function nyalakanHp() { if (!hp) { hp = true; await ulang("/hp"); } else await jendela.loadURL(`${ALAMAT}/hp`); pasangMenu(); }
async function matikanHp() { hp = false; await ulang("/dashboard"); pasangMenu(); }

// ------------------------------------------------------------------- Data
/** Menyalin data versi ZIP. Data yang sedang dipakai disisihkan, tidak dihapus. */
async function pakaiDataLama() {
  const { filePaths: [dipilih] } = await dialog.showOpenDialog(jendela, { title: "Pilih folder MTeacher atau folder datanya", buttonLabel: "Pakai data ini", properties: ["openDirectory"] });
  if (!dipilih) return;
  const calon = [dipilih, path.join(dipilih, "Data MTeacher"), path.join(dipilih, "Data SIM GURU")];
  const asal = calon.find((f) => existsSync(path.join(f, "Database MTeacher.xlsx")) || existsSync(path.join(f, "Database SIM GURU.xlsx")));
  if (!asal) return void dialog.showMessageBox(jendela, { type: "warning", message: "Data MTeacher tidak ditemukan di folder itu.", detail: "Pilih folder yang berisi \"Database MTeacher.xlsx\"." });
  if (path.resolve(asal) === path.resolve(folderData)) return void dialog.showMessageBox(jendela, { message: "Folder itu memang yang sedang dipakai." });
  const { response } = await dialog.showMessageBox(jendela, { type: "question", buttons: ["Pakai data ini", "Batal"], defaultId: 0, cancelId: 1, message: "Ganti data MTeacher dengan data dari folder ini?", detail: `${asal}\n\nData yang sekarang tidak dihapus, hanya disimpan di folder terpisah.` });
  if (response === 0) await ulang("/login", () => gantiData(asal));
}
function gantiData(asal) {
  const baru = `${folderData}.baru`;
  rmSync(baru, { recursive: true, force: true });
  cpSync(asal, baru, { recursive: true }); // disalin penuh dulu, baru ditukar
  if (existsSync(folderData)) renameSync(folderData, `${folderData} (sebelum diganti ${new Date().toISOString().slice(0, 19).replaceAll(":", ".").replace("T", " ")})`);
  renameSync(baru, folderData);
}

// ------------------------------------------------------------------- Menu
function pasangMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "MTeacher", submenu: [
      { label: "Izinkan akses dari HP", type: "checkbox", checked: hp, click: () => void (hp ? matikanHp() : nyalakanHp()) },
      { type: "separator" },
      { label: "Buka folder data", click: () => void shell.openPath(folderData) },
      { label: "Pakai data dari versi lama...", click: () => void pakaiDataLama() },
      { type: "separator" },
      { role: "about", label: "Tentang MTeacher" },
      { role: "quit", label: "Keluar" },
    ] },
    { label: "Edit", submenu: [{ role: "undo", label: "Urungkan" }, { role: "redo", label: "Ulangi" }, { type: "separator" }, { role: "cut", label: "Potong" }, { role: "copy", label: "Salin" }, { role: "paste", label: "Tempel" }, { role: "selectAll", label: "Pilih semua" }] },
    { label: "Tampilan", submenu: [
      { label: "Kembali", accelerator: "Alt+Left", click: () => jendela.webContents.navigationHistory.goBack() },
      { role: "reload", label: "Muat ulang" }, { type: "separator" },
      { role: "zoomIn", label: "Perbesar" }, { role: "zoomOut", label: "Perkecil" }, { role: "resetZoom", label: "Ukuran asli" }, { type: "separator" }, { role: "togglefullscreen", label: "Layar penuh" },
    ] },
  ]));
}

// ---------------------------------------------------------------- Jendela
const milikSendiri = (url) => { try { return new URL(url).origin === ALAMAT; } catch { return false; } };
function buatJendela() {
  jendela = new BrowserWindow({ width: 1280, height: 820, minWidth: 380, minHeight: 500, title: "MTeacher", backgroundColor: "#0f2342", webPreferences: { preload: path.join(SINI, "pramuat.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  jendela.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent('<title>MTeacher</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0f2342;color:#fff;font:600 18px system-ui">MTeacher sedang disiapkan...</body>')}`);
  const isi = jendela.webContents;
  isi.setWindowOpenHandler(() => ({ action: "deny" }));
  isi.on("will-navigate", (e, url) => { if (!milikSendiri(url)) e.preventDefault(); });
  // Halaman nilai menahan jendela selama ada isian yang belum disimpan.
  isi.on("will-prevent-unload", (e) => { if (dialog.showMessageBoxSync(jendela, { type: "warning", buttons: ["Tetap di sini", "Tinggalkan"], defaultId: 0, cancelId: 0, message: "Ada nilai yang belum disimpan.", detail: "Isian itu akan hilang kalau halaman ini ditinggalkan." }) === 1) e.preventDefault(); });
  jendela.on("closed", () => { jendela = undefined; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (jendela?.isMinimized()) jendela.restore(); jendela?.focus(); });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", (e) => { if (!layanan) return; e.preventDefault(); keluar = true; void tutupLayanan().then(() => app.quit()); });
  ipcMain.handle("nyalakan-hp", (e) => { if (milikSendiri(e.senderFrame.url)) return nyalakanHp(); });

  void app.whenReady().then(async () => {
    const kamera = (wc, izin, asal) => izin === "media" && milikSendiri(asal);
    session.defaultSession.setPermissionCheckHandler((wc, izin, asal) => kamera(wc, izin, asal) || (izin === "clipboard-sanitized-write" && milikSendiri(asal)));
    session.defaultSession.setPermissionRequestHandler(async (wc, izin, jawab, rinci) => {
      if (!kamera(wc, izin, rinci.requestingUrl) || rinci.mediaTypes?.includes("audio")) return jawab(false);
      jawab(!MAC || UJI || await systemPreferences.askForMediaAccess("camera"));
    });
    mkdirSync(induk, { recursive: true });
    app.setAboutPanelOptions({ applicationName: "MTeacher", applicationVersion: app.getVersion(), version: "", copyright: "Dibuat oleh Akhdanqoshid\n© 2026 Akhdanqoshid" });
    pasangMenu();
    buatJendela();
    sibuk = true;
    try { await mulaiLayanan(); await jendela?.loadURL(ALAMAT); } catch (e) { gagalMulai(e); } finally { sibuk = false; }
  });
}
