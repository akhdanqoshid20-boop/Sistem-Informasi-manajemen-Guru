import { Nav } from "@/components/layout/nav";
import { Topbar } from "@/components/layout/topbar";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSchool } from "@/services/reference";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  const db = await createClient();
  const [school, { count }] = await Promise.all([
    getSchool(),
    db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  return (
    <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] print:block">
      <a href="#konten" className="sr-only z-50 rounded-lg bg-card px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Langsung ke konten</a>
      <aside className="no-print sticky top-0 hidden h-dvh lg:block"><Nav /></aside>
      <div className="min-w-0">
        <Topbar
          schoolName={school.name} unread={count ?? 0}
          user={{ id: profile.id, name: profile.full_name, email: profile.email, roleLabel: profile.role === "administrator" ? "Administrator" : "Guru" }}
        />
        <main id="konten" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  );
}
