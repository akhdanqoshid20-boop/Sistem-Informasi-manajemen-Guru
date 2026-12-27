import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { anon, createUser, ok, service, signIn, sql, type Client } from "./helpers";

// Akhiran acak supaya tes bisa diulang tanpa mengosongkan database.
const x = randomUUID().slice(0, 6);
const mail = (n: string) => `${n}.${x}@uji.test`;
let admin: Client, budi: Client, sari: Client;
let budiId: string, sariId: string, adminId: string;
let yearId: string, semId: string, sem2Id: string, classA: string, classB: string, mtk: string, ipa: string;
let andi: string, bela: string, citra: string;
const tokens: Record<string, string> = {};
const today = () => sql("select private.today()");
const scan = (c: Client, session: string, token: string, confirmed = false) =>
  c.rpc("scan_attendance", { p_session: session, p_token: token, p_confirmed: confirmed }).then((r) => ok(r) as { code: string; status?: string; student?: unknown });
const student = (nis: string, name: string, cls?: string) =>
  admin.rpc("save_student", { p_student: { nis: `${nis}${x}`, full_name: name, gender: "P", class_id: cls ?? "" } }).then(ok);

beforeAll(async () => {
  sql(`select private.jadikan_admin('${mail("admin")}')`);
  adminId = await createUser(mail("admin"), "Admin Uji");
  admin = await signIn(mail("admin"));
  ok(await admin.rpc("invite_account", { p_email: mail("budi"), p_role: "guru" }));
  budiId = await createUser(mail("budi"), "Budi");
  sariId = await createUser(mail("sari"), "Sari");
  budi = await signIn(mail("budi"));
  sari = await signIn(mail("sari"));

  // Pakai tahun ajaran yang mencakup hari ini kalau sudah ada, kalau belum buat.
  const existing = sql("select id from academic_years where private.today() between start_date and end_date");
  const y = Number(today().slice(0, 4)), start = Number(today().slice(5, 7)) >= 7 ? y : y - 1;
  yearId = existing || ok(await admin.rpc("save_academic_year", {
    p_id: null as unknown as string, p_name: `${start}/${start + 1}`, p_start: `${start}-07-01`, p_second_start: `${start + 1}-01-01`, p_end: `${start + 1}-06-30`,
  }));
  semId = sql(`select id from semesters where academic_year_id='${yearId}' and private.today() between start_date and end_date`);
  sem2Id = sql(`select id from semesters where academic_year_id='${yearId}' and id<>'${semId}'`);
  ok(await admin.rpc("activate_semester", { p_semester: semId }).then((r) => ({ ...r, data: 1 })));

  const level = ok(await admin.from("education_levels").insert({ name: `SMA ${x}` }).select().single());
  const grade = ok(await admin.from("grades").insert({ name: "10", education_level_id: level.id }).select().single());
  const cls = (name: string, homeroom?: string) => admin.from("classes")
    .insert({ name: `${name}-${x}`, grade_id: grade.id, academic_year_id: yearId, homeroom_teacher_id: homeroom }).select().single().then(ok);
  classA = (await cls("A")).id;
  classB = (await cls("B")).id;
  mtk = ok(await admin.from("subjects").insert({ code: `MTK-${x.toUpperCase()}`, name: "Matematika" }).select().single()).id;
  ipa = ok(await admin.from("subjects").insert({ code: `IPA-${x.toUpperCase()}`, name: "IPA" }).select().single()).id;
  ok(await admin.from("teacher_assignments").insert({ teacher_id: budiId, subject_id: mtk, class_id: classA, semester_id: semId, academic_year_id: yearId }).select());
  andi = await student("1", "Andi", classA);
  bela = await student("2", "Bela", classA);
  citra = await student("3", "Citra", classB);
  expect(ok(await admin.rpc("generate_qr_tokens", { p_students: [andi, bela, citra] }))).toBe(3);
  for (const t of ok(await admin.from("student_qr_tokens").select("student_id, token").in("student_id", [andi, bela, citra]))) tokens[t.student_id] = `SG1:${t.token}`;
});

describe("akun dan role", () => {
  it("login baru menunggu persetujuan, undangan langsung aktif", async () => {
    const rows = ok(await admin.from("profiles").select("id, role, status").in("id", [adminId, budiId, sariId]));
    const by = Object.fromEntries(rows.map((r) => [r.id, `${r.role}/${r.status}`]));
    expect(by).toEqual({ [adminId]: "administrator/aktif", [budiId]: "guru/aktif", [sariId]: "guru/menunggu" });
  });
  it("email undangan yang belum terverifikasi tidak aktif", async () => {
    ok(await admin.rpc("invite_account", { p_email: mail("palsu"), p_role: "administrator" }));
    const id = await createUser(mail("palsu"), "Palsu", false);
    expect(sql(`select role||'/'||status from profiles where id='${id}'`)).toBe("guru/menunggu");
    await service().auth.admin.updateUserById(id, { email_confirm: true });
    expect(sql(`select role||'/'||status from profiles where id='${id}'`)).toBe("administrator/aktif");
  });
  it("admin menerima notifikasi akun menunggu, bukan akun undangan", async () => {
    const n = ok(await admin.from("notifications").select("body")).map((r) => r.body).join();
    expect(n).toContain(mail("sari"));
    expect(n).not.toContain(mail("budi"));
  });
  it("pengguna tidak bisa mengubah role atau status sendiri", async () => {
    expect((await budi.from("profiles").update({ role: "administrator" }).eq("id", budiId)).error?.code).toBe("42501");
    expect((await sari.from("profiles").update({ status: "aktif" }).eq("id", sariId)).error?.code).toBe("42501");
    expect((await budi.rpc("manage_account", { p_user: budiId, p_role: "administrator", p_status: "aktif" })).error?.code).toBe("42501");
    expect((await admin.rpc("manage_account", { p_user: adminId, p_role: "guru", p_status: "aktif" })).error?.code).toBe("42501");
    expect((await budi.rpc("jadikan_admin" as never, { p_email: mail("budi") } as never)).error).toBeTruthy();
  });
  it("akun menunggu dan pengunjung anonim tidak melihat apa pun", async () => {
    for (const t of ["schools", "classes", "students", "subjects", "attendance_records", "student_grades"] as const) {
      expect(ok(await sari.from(t).select("id"))).toEqual([]);
      expect((await anon().from(t).select("id")).error).toBeTruthy();
    }
    expect((await anon().rpc("global_search", { p_query: "andi" })).error).toBeTruthy();
    expect(ok(await sari.rpc("teacher_directory"))).toEqual([]);
  });
});

describe("batas akses guru", () => {
  it("hanya melihat kelas dan siswa yang ditugaskan", async () => {
    expect(ok(await budi.from("classes").select("id")).map((c) => c.id)).toEqual([classA]);
    expect(ok(await budi.from("students").select("id")).map((s) => s.id).sort()).toEqual([andi, bela].sort());
    expect(ok(await budi.from("profiles").select("id"))).toHaveLength(1);
  });
  it("tidak bisa menulis data sekolah, siswa, atau membuat QR", async () => {
    expect((await budi.from("classes").insert({ name: "Z", grade_id: randomUUID(), academic_year_id: yearId })).error).toBeTruthy();
    expect(ok(await budi.from("schools").update({ name: "Diretas" }).not("id", "is", null).select())).toEqual([]);
    expect((await budi.rpc("save_student", { p_student: { nis: "x", full_name: "x", gender: "L" } })).error?.code).toBe("42501");
    expect((await budi.rpc("import_students", { p_rows: [] })).error?.code).toBe("42501");
    expect((await budi.rpc("generate_qr_tokens", { p_students: [andi], p_replace: true })).error?.code).toBe("42501");
    expect(ok(await budi.from("student_qr_tokens").select("id"))).toEqual([]);
    ok(await budi.from("students").delete().eq("id", andi).select());
    expect(sql(`select count(*) from students where id='${andi}'`)).toBe("1");
  });
  it("tidak bisa menulis absensi, nilai, atau audit langsung ke tabel", async () => {
    expect((await budi.from("attendance_records").insert({ session_id: randomUUID(), student_id: andi, status: "hadir", method: "manual" })).error?.code).toBe("42501");
    expect((await budi.from("student_grades").insert({ component_id: randomUUID(), student_id: andi, score: 100 })).error?.code).toBe("42501");
    expect((await budi.from("audit_logs").delete().not("id", "is", null)).error?.code).toBe("42501");
  });
});

describe("absensi QR", () => {
  let session: string;
  const open = (c: Client, over: object = {}) => c.rpc("open_attendance_session", { p_class: classA, p_subject: mtk, p_date: today(), p_name: `Sesi ${x}`, ...over });
  it("guru hanya membuka sesi untuk kelas dan mapelnya", async () => {
    expect((await open(budi, { p_class: classB })).error?.code).toBe("42501");
    expect((await open(budi, { p_subject: ipa })).error?.code).toBe("42501");
    expect((await open(sari)).error?.code).toBe("42501");
    session = ok(await open(budi));
    expect((await open(budi)).error?.message).toContain("sudah ada");
  });
  it("scan valid tercatat hadir dengan waktu server, scan ulang ditolak", async () => {
    const r = await scan(budi, session, tokens[andi]);
    expect(r).toMatchObject({ code: "berhasil", status: "hadir" });
    expect(await scan(budi, session, tokens[andi])).toMatchObject({ code: "sudah_absen" });
  });
  it("sepuluh scan bersamaan hanya menghasilkan satu catatan", async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, () => scan(budi, session, tokens[bela])));
    expect(rs.filter((r) => r.code === "berhasil")).toHaveLength(1);
    expect(sql(`select count(*) from attendance_records where session_id='${session}' and student_id='${bela}'`)).toBe("1");
  });
  it("menolak siswa kelas lain tanpa membocorkan identitas, dan QR asing", async () => {
    expect(await scan(budi, session, tokens[citra])).toEqual({ code: "bukan_kelas_ini" });
    expect(await scan(budi, session, "SG1:" + "0".repeat(40))).toEqual({ code: "qr_tidak_dikenal" });
    expect(await scan(budi, session, "https://contoh.com")).toEqual({ code: "qr_tidak_dikenal" });
    expect((await sari.rpc("scan_attendance", { p_session: session, p_token: tokens[andi] })).error?.code).toBe("42501");
  });
  it("QR yang dibuat ulang mematikan QR lama", async () => {
    ok(await admin.rpc("generate_qr_tokens", { p_students: [andi], p_replace: true }));
    expect((await scan(budi, session, tokens[andi])).code).toBe("qr_tidak_dikenal");
  });
  it("edit manual tercatat di riwayat, sesi tertutup butuh alasan", async () => {
    ok(await budi.rpc("set_attendance", { p_session: session, p_student: bela, p_status: "sakit" }));
    ok(await budi.rpc("close_attendance_session", { p_session: session }).then((r) => ({ ...r, data: 1 })));
    expect((await scan(budi, session, tokens[bela])).code).toBe("sesi_ditutup");
    expect((await budi.rpc("set_attendance", { p_session: session, p_student: bela, p_status: "izin" })).error?.message).toContain("alasan");
    ok(await budi.rpc("set_attendance", { p_session: session, p_student: bela, p_status: "izin", p_note: "Surat menyusul" }));
    const h = ok(await budi.from("attendance_status_history").select("old_status, new_status, changed_by").eq("student_id", bela).order("created_at"));
    expect(h.map((r) => r.new_status)).toEqual(["hadir", "sakit", "izin"]);
    expect(h.every((r) => r.changed_by === budiId)).toBe(true);
    expect((await budi.rpc("set_attendance", { p_session: session, p_student: citra, p_status: "hadir", p_note: "x" })).error).toBeTruthy();
  });
  it("terlambat, konfirmasi guru, alpa otomatis, dan buka ulang", async () => {
    // Batas 00:00 hari ini selalu sudah lewat.
    const s = ok(await open(budi, { p_name: `Telat ${x}`, p_late_after: "00:00", p_require_confirmation: true }));
    expect((await scan(budi, s, tokens[bela])).code).toBe("perlu_konfirmasi");
    expect(sql(`select count(*) from attendance_records where session_id='${s}'`)).toBe("0");
    expect(await scan(budi, s, tokens[bela], true)).toMatchObject({ code: "berhasil", status: "terlambat" });
    expect(ok(await budi.rpc("close_attendance_session", { p_session: s }))).toBe(1);
    expect(sql(`select status||'/'||method from attendance_records where session_id='${s}' and student_id='${andi}'`)).toBe("alpa/otomatis");
    await budi.rpc("reopen_attendance_session", { p_session: s });
    expect(sql(`select count(*) from attendance_records where session_id='${s}'`)).toBe("1");
    expect((await budi.rpc("delete_attendance_session", { p_session: s })).error?.code).toBe("42501");
    ok(await budi.rpc("close_attendance_session", { p_session: s }));
  });
  it("rekap menghitung persentase kehadiran", async () => {
    type Row = { key: string; hadir: number; terlambat: number; izin: number; alpa: number; total: number; persentase: number };
    const rows = ok(await budi.rpc("attendance_report", { p_group: "siswa", p_class: classA })) as unknown as Row[];
    expect(rows.find((r) => r.key === andi)).toMatchObject({ hadir: 1, alpa: 1, total: 2, persentase: 50 });
    expect(rows.find((r) => r.key === bela)).toMatchObject({ izin: 1, terlambat: 1, total: 2, persentase: 50 });
    expect(ok(await budi.rpc("attendance_report", { p_group: "siswa", p_class: classB }))).toEqual([]);
  });
});

describe("nilai", () => {
  const key = () => ({ p_class: classA, p_subject: mtk, p_semester: semId });
  const comps = [["tugas", 20], ["kuis", 10], ["praktik", 20], ["uts", 20], ["uas", 30]].map(([c, w]) => ({ category: c, name: String(c), weight: w }));
  it("menolak total bobot selain 100% dan guru yang bukan pengampu", async () => {
    expect((await budi.rpc("save_grade_components", { ...key(), p_items: comps.slice(1) })).error?.message).toContain("Sekarang 80%");
    expect((await budi.rpc("save_grade_components", { ...key(), p_items: [] })).error).toBeTruthy();
    expect((await budi.rpc("save_grade_components", { ...key(), p_subject: ipa, p_items: comps })).error?.code).toBe("42501");
    expect((await budi.rpc("save_grade_components", { ...key(), p_semester: sem2Id, p_items: comps })).error?.code).toBe("42501");
  });
  it("menghitung nilai akhir berbobot dan nilai sementara", async () => {
    await budi.rpc("save_grade_components", { ...key(), p_items: comps });
    const c = ok(await budi.from("grade_components").select("*").eq("class_id", classA).order("sort_order"));
    expect(c).toHaveLength(5);
    const scores = [80, 90, 70, 85, 95]; // 16 + 9 + 14 + 17 + 28,5 = 84,5
    ok(await budi.rpc("save_student_grades", { ...key(), p_items: [
      ...c.map((g, i) => ({ component_id: g.id, student_id: andi, score: scores[i] })),
      { component_id: c[0].id, student_id: bela, score: 60 }, { component_id: c[1].id, student_id: bela, score: 90 },
    ] }));
    const f = ok(await budi.from("final_grades").select("*").eq("class_id", classA));
    expect(f.find((r) => r.student_id === andi)).toMatchObject({ final_score: 84.5, provisional_score: 84.5 });
    expect(f.find((r) => r.student_id === bela)).toMatchObject({ final_score: null, provisional_score: 70, graded_count: 2 });
    // Mengubah bobot dan nama tidak menghilangkan nilai; menghapus komponen berisi nilai ditolak.
    const swapped = c.map((g, i) => ({ ...g, name: c[(i + 1) % 5].name }));
    expect((await budi.rpc("save_grade_components", { ...key(), p_items: swapped })).error).toBeNull();
    expect((await budi.rpc("save_grade_components", { ...key(), p_items: [{ category: "uas", name: "UAS", weight: 100 }] })).error?.message).toContain("berisi nilai");
  });
  it("menolak nilai di luar 0-100 dan siswa dari kelas lain", async () => {
    const [c] = ok(await budi.from("grade_components").select("id").eq("class_id", classA));
    const save = (student_id: string, score: number) => budi.rpc("save_student_grades", { ...key(), p_items: [{ component_id: c.id, student_id, score }] });
    expect((await save(andi, 101)).error).toBeTruthy();
    expect((await save(citra, 90)).error).toBeTruthy();
  });
});

describe("data siswa dan admin", () => {
  it("siswa yang punya riwayat tidak bisa dihapus, yang kosong bisa", async () => {
    expect((await admin.from("students").delete().eq("id", andi)).error?.code).toBe("23503");
    const s = await student("9", "Kosong", classB);
    expect(ok(await admin.from("students").delete().eq("id", s).select())).toHaveLength(1);
  });
  it("impor membuat, memperbarui, dan melaporkan baris gagal", async () => {
    const r = ok(await admin.rpc("import_students", { p_rows: [
      { row: 2, nis: `50${x}`, full_name: "Dewi", gender: "P", class_id: classB, address: "Jl. Mawar" },
      { row: 3, nis: `50${x}`, full_name: "Dewi Ayu", gender: "P", address: "" },
      { row: 4, nis: `51${x}`, full_name: "Eko", gender: "Q" },
    ] })) as { created: number; updated: number; errors: { row: number }[] };
    expect(r).toMatchObject({ created: 1, updated: 1, errors: [{ row: 4 }] });
    expect(sql(`select full_name||'|'||address from students where nis='50${x}'`)).toBe("Dewi Ayu|Jl. Mawar");
  });
  it("tingkatan yang masih dipakai tidak bisa dihapus", async () => {
    const g = sql(`select grade_id from classes where id='${classA}'`);
    expect((await admin.from("grades").delete().eq("id", g)).error?.code).toBe("23503");
  });
  it("dashboard dan pencarian mengikuti hak akses", async () => {
    type D = { students: number; classes: number; today: { hadir: number }; recent: unknown[] };
    const b = ok(await budi.rpc("dashboard_summary", { p_semester: semId })) as unknown as D;
    expect(b).toMatchObject({ students: 2, classes: 1 });
    const found = ok(await budi.rpc("global_search", { p_query: "Citra" })) as unknown[];
    expect(found).toEqual([]);
    expect((ok(await admin.rpc("global_search", { p_query: `3${x}` })) as unknown[]).length).toBe(1);
  });
  it("audit mencatat pelaku dan tidak menyimpan token QR", async () => {
    expect(ok(await admin.from("audit_logs").select("actor_id").eq("entity_id", classA))[0].actor_id).toBe(adminId);
    expect(sql(`select count(*) from audit_logs where changes ? 'token'`)).toBe("0");
    expect(ok(await budi.from("audit_logs").select("actor_id")).every((r) => r.actor_id === budiId)).toBe(true);
  });
  it("menonaktifkan akun langsung mencabut akses", async () => {
    ok(await admin.rpc("manage_account", { p_user: budiId, p_role: "guru", p_status: "nonaktif" }).then((r) => ({ ...r, data: 1 })));
    expect(ok(await budi.from("students").select("id"))).toEqual([]);
    expect(ok(await budi.from("grade_components").select("id"))).toEqual([]);
  });
});
