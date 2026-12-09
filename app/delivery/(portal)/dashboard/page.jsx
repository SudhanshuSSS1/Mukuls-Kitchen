import { requireDeliveryPartner } from '@/lib/services/auth';
import { DeliveryDashboardClient } from '@/components/delivery/DeliveryDashboardClient';

export const dynamic = 'force-dynamic';

export default async function DeliveryDashboardPage() {
  const { partner, adminClient, supabase } = await requireDeliveryPartner();
  const db = adminClient || supabase;

  let deliveries = [];
  if (partner) {
    const { data } = await db
      .from('deliveries')
      .select('*, order:orders(*, items:order_items(*))')
      .eq('delivery_partner_id', partner.id)
      .order('assigned_at', { ascending: false });
    deliveries = data || [];
  }

  return <DeliveryDashboardClient partner={partner} initialDeliveries={deliveries} />;
}
