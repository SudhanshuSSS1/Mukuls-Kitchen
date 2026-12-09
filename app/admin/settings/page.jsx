import { getBusinessSettings } from '@/lib/data/store';
import { SettingsForm } from '@/components/admin/SettingsForm';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const { settings } = await getBusinessSettings();
  return <SettingsForm initialSettings={settings} />;
}
