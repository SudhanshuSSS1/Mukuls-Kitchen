import { redirect } from 'next/navigation';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { getBusinessSettings } from '@/lib/data/store';
import { DeliveryShell } from '@/components/delivery/DeliveryShell';

export default async function DeliveryPortalLayout({ children }) {
  const { user, profile } = await getCurrentUserWithProfile();
  if (!user) redirect('/delivery/login');
  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== 'delivery_partner' && profile.role !== 'admin')
  ) {
    redirect('/');
  }

  const { settings } = await getBusinessSettings();

  return <DeliveryShell brandName={settings?.brand_name}>{children}</DeliveryShell>;
}
