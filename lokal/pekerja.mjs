/** Menyusun file Excel di thread terpisah supaya pemindaian absensi tidak tersendat saat datanya banyak. */
import { parentPort, workerData } from "node:worker_threads";
import { kerangka, padatkan, xmlSheet, zip } from "./xlsx.mjs";

const tetap = kerangka(workerData.nama), sheet = new Map();
parentPort.on("message", ({ no, isi }) => {
  try {
    for (const s of isi) sheet.set(s.urut, padatkan(`xl/worksheets/sheet${s.urut}.xml`, xmlSheet(s)));
    const buf = zip([...tetap, ...[...sheet].sort((a, b) => a[0] - b[0]).map(([, e]) => e)]);
    parentPort.postMessage({ no, buf });
  } catch (e) { parentPort.postMessage({ no, galat: e.message }); }
});
