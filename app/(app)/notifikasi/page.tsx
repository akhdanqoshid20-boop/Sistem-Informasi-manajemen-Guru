import { Bell } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader } from "@/components/shared/states";
import { Card } from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { getSchool } from "@/services/reference";
import { formatDateTime } from "@/utils/format";
import { NotificationRow, ReadAll } from "./notification-row";

export const metadata: Metadata = { title: "Notifikasi" };

export default async function NotificationsPage() {
  await requireProfile();
  const db = await createClient();
  const [school, rows] = await Promise.all([getSchool(), db.from("notifications").select("*").order("created_at", { ascending: false }).limit(100).then(unwrap)]);
  return (
    <>
      <PageHeader title="Notifikasi" actions={rows.some((r) => !r.read_at) && <ReadAll />} />
      <Card className="max-w-3xl">
        {rows.length ? <ul className="divide-y">{rows.map((r) => <NotificationRow key={r.id} id={r.id} title={r.title} body={r.body} link={r.link} unread={!r.read_at} time={formatDateTime(r.created_at, school.timezone)} />)}</ul>
          : <EmptyState icon={Bell} title="Belum ada notifikasi">Penugasan kelas dan persetujuan akun akan muncul di sini.</EmptyState>}
      </Card>
    </>
  );
}
