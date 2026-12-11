import { redirect } from 'next/navigation';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { getBusinessSettings } from '@/lib/data/store';
import { AdminShell } from '@/components/admin/AdminShell';

export default async function AdminLayout({ children }) {
  const { user, profile } = await getCurrentUserWithProfile();

  if (!user) {
    redirect('/owner/login?next=/admin/dashboard');
  }
  if (!profile || profile.role !== 'admin' || !profile.is_active) {
    redirect('/');
  }

  const { settings } = await getBusinessSettings();

  return <AdminShell brandName={settings?.brand_name}>{children}</AdminShell>;
}
