/** Layanan data versi komputer dengan folder sementara, plus pintu SQL khusus tes. */
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { mulaiLayanan } from "../../lokal/layanan.mjs";

const folderData = process.env.UJI_DATA ?? mkdtempSync(path.join(tmpdir(), "mteacher-"));
const layanan = await mulaiLayanan({ folderData, folderMigrasi: "lokal/database", port: 3211, portAplikasi: 3210, portHp: 3443 });
createServer(async (req, res) => {
  let s = ""; for await (const b of req) s += b;
  try {
    const r = await layanan.db.query(s, [], { rowMode: "array", parsers: new Proxy({}, { get: () => (v) => v, has: () => true }) });
    res.end(r.rows.map((x) => x.map((v) => (v === null ? "" : v === true ? "t" : v === false ? "f" : String(v))).join("|")).join("\n"));
  } catch (e) { res.writeHead(400).end(e.message); }
}).listen(3299, "127.0.0.1");
if (process.argv[2] === "aplikasi") {
  const server = path.resolve(process.env.UJI_PAKET ?? "paket-lokal/MTeacher", "sistem/server/server.js");
  Object.assign(process.env, { NODE_ENV: "production", HOSTNAME: "127.0.0.1", PORT: "3210" });
  process.chdir(path.dirname(server));
  createRequire(server)(server);
}
console.log(`SIAP ${folderData}`);
