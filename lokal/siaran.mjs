/** Mengirim perubahan ke layar yang sedang terbuka. Meniru bagian Supabase Realtime (postgres_changes) yang dipakai aplikasi. */
import { WebSocketServer } from "ws";
import { sebagai } from "./mesin.mjs";

const TABEL = new Set(["notifications", "attendance_records", "attendance_sessions"]);

/** Mengembalikan fungsi pemasang, karena laptop dan HP masuk lewat server yang berbeda. */
export async function siapkanSiaran(db, akun) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 65536 }), langganan = new Set();
  const pasang = (server, bolehMasuk) => server.on("upgrade", (req, socket, head) => {
    socket.on("error", () => socket.destroy());
    if (!bolehMasuk(req) || !req.url.startsWith("/realtime/v1/websocket")) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => sambung(ws));
  });

  function sambung(ws) {
    const saluran = new Map(), kirim = (join, ref, topik, acara, isi) => { if (ws.readyState === 1) ws.send(JSON.stringify([join, ref, topik, acara, isi])); };
    const lepas = (topik) => { langganan.delete(saluran.get(topik)); saluran.delete(topik); };
    ws.on("message", (data) => {
      let m; try { m = JSON.parse(data.toString()); } catch { return; }
      if (!Array.isArray(m)) return;
      const [join, ref, topik, acara, isi] = m, balas = (status, response) => kirim(join, ref, topik, "phx_reply", { status, response });
      if (acara === "phx_join") {
        const orang = akun.periksa(isi?.access_token), minta = isi?.config?.postgres_changes ?? [];
        if (!orang) return balas("error", { reason: "Sesi tidak sah." });
        if (!minta.every((f) => f.schema === "public" && TABEL.has(f.table) && /^\w+=eq\.[0-9a-f-]{36}$/i.test(f.filter ?? ""))) return balas("error", { reason: "Langganan tidak didukung." });
        lepas(topik);
        const l = { user: orang.sub, topik, kirim: (i) => kirim(null, null, topik, "postgres_changes", i), filter: minta.map((f, i) => ({ ...f, id: i + 1 })) };
        saluran.set(topik, l); langganan.add(l);
        balas("ok", { postgres_changes: l.filter });
        kirim(null, null, topik, "system", { status: "ok", extension: "postgres_changes", channel: topik.replace("realtime:", ""), message: "Subscribed to PostgreSQL" });
      } else if (acara === "phx_leave") { lepas(topik); balas("ok", {}); }
      else if (acara === "heartbeat") balas("ok", {});
    });
    ws.on("close", () => saluran.forEach((l) => langganan.delete(l)));
    ws.on("error", () => ws.terminate());
  }

  await db.listen("siaran", (teks) => {
    const p = JSON.parse(teks);
    for (const l of langganan) {
      const ids = l.filter.filter((f) => {
        const [k, v] = f.filter.split("=eq.");
        // Baris yang dihapus hanya membawa ID, jadi semua pelanggan tabelnya diberi tahu tanpa isi.
        return f.table === p.table && (f.event === "*" || f.event === p.type) && (p.type === "DELETE" || String(p.record[k]) === v);
      }).map((f) => f.id);
      if (!ids.length) continue;
      const data = { schema: "public", table: p.table, type: p.type, commit_timestamp: new Date().toISOString(), columns: [], record: p.record ?? {}, old_record: p.old_record ?? {}, errors: null };
      if (p.type === "DELETE") { l.kirim({ ids, data }); continue; }
      // Hanya dikirim kalau pengguna itu memang boleh membaca barisnya.
      sebagai(db, l.user, async (tx) => (await tx.query(`select 1 from public.${p.table} where id = $1`, [p.record.id])).rows.length)
        .then((n) => { if (n) l.kirim({ ids, data }); }).catch(() => {});
    }
  });
  return { wss, pasang };
}
