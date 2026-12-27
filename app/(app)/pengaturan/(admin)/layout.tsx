import { PageHeader } from "@/components/shared/states";
import { requireAdmin } from "@/lib/auth";
import { SettingsTabs } from "./tabs";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <><PageHeader title="Pengaturan" /><SettingsTabs />{children}</>;
}
