import type { Metadata } from "next";
import { Badge, type Tone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { MODE_LOKAL } from "@/lib/env";
import { requireAdmin } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/utils/format";
import { AccountMenu, ApproveButtons, CancelInvite, InviteButton } from "./account-forms";

export const metadata: Metadata = { title: "Akun guru" };
const STATUS: Record<string, [string, Tone]> = { aktif: ["Aktif", "green"], menunggu: ["Menunggu", "amber"], nonaktif: ["Nonaktif", "neutral"] };

export default async function AccountsPage() {
  const me = await requireAdmin();
  const db = await createClient();
  const [accounts, invites] = await Promise.all([
    db.from("profiles").select("*").order("full_name").then(unwrap),
    db.from("account_invitations").select("*").is("accepted_at", null).order("created_at", { ascending: false }).then(unwrap),
  ]);
  const waiting = accounts.filter((a) => a.status === "menunggu");
  return (
    <div className="space-y-4">
      {waiting.length > 0 && (
        <Card className="border-warning/50">
          <CardHeader title={`${waiting.length} akun menunggu persetujuan`} description="Setujui hanya orang yang Anda kenal sebagai guru di sekolah ini." />
          <ul className="divide-y border-t">{waiting.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{a.full_name}</p><p className="truncate text-sm text-muted-foreground">{a.email}, mendaftar {formatDate(a.created_at)}</p></div><ApproveButtons id={a.id} name={a.full_name} /></li>)}</ul>
        </Card>
      )}
      <Card>
        <CardHeader title="Semua akun" description="Akun yang dinonaktifkan langsung kehilangan akses, tapi datanya tetap ada." action={<InviteButton />} />
        <Table><THead><tr><Th>Nama</Th><Th className="hidden md:table-cell">Email</Th><Th className="hidden sm:table-cell">NIP</Th><Th>Peran</Th><Th>Status</Th><Th><span className="sr-only">Tindakan</span></Th></tr></THead>
          <TBody>{accounts.filter((a) => a.status !== "menunggu").map((a) => (
            <tr key={a.id}><Td className="font-semibold">{a.full_name}{a.id === me.id && <span className="font-normal text-muted-foreground"> (Anda)</span>}<span className="block max-w-48 truncate text-xs font-normal text-muted-foreground md:hidden">{a.email}</span></Td><Td className="hidden md:table-cell">{a.email}</Td><Td className="hidden sm:table-cell">{a.nip ?? "-"}</Td>
              <Td><Badge tone={a.role === "administrator" ? "navy" : "sky"}>{a.role === "administrator" ? "Administrator" : "Guru"}</Badge></Td><Td><Badge tone={STATUS[a.status][1]}>{STATUS[a.status][0]}</Badge></Td>
              <Td className="text-right">{a.id !== me.id && <AccountMenu id={a.id} name={a.full_name} role={a.role} active={a.status === "aktif"} />}</Td></tr>
          ))}</TBody></Table>
      </Card>
      {invites.length > 0 && (
        <Card><CardHeader title="Terdaftar, belum pernah login" description={MODE_LOKAL ? "Akun ini langsung aktif saat pemilik email mendaftar di halaman masuk." : "Akun ini langsung aktif saat pemilik email login dengan Google."} />
          <ul className="divide-y border-t">{invites.map((i) => <li key={i.id} className="flex items-center gap-3 px-5 py-3 text-sm"><span className="min-w-0 flex-1 truncate font-medium">{i.email}</span><Badge>{i.role === "administrator" ? "Administrator" : "Guru"}</Badge><CancelInvite id={i.id} email={i.email} /></li>)}</ul></Card>
      )}
    </div>
  );
}
