import { SettingsForm } from '@/components/Admin';
import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data';
export default async function Page() {
  await requireAdmin();
  return <><h1>Hero text & site details</h1><SettingsForm settings={await getSettings()} /></>;
}
