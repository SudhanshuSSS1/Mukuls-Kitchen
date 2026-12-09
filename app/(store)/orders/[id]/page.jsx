import { notFound, redirect } from 'next/navigation';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { getBusinessSettings } from '@/lib/data/store';
import { OrderTrackingClient } from '@/components/store/OrderTrackingClient';

export const dynamic = 'force-dynamic';

export default async function OrderDetailPage({ params }) {
  const { id } = await params;
  const { user, profile, supabase } = await getCurrentUserWithProfile();
  if (!user) redirect(`/login?next=/orders/${id}`);

  const { data: order } = await supabase
    .from('orders')
    .select('*, items:order_items(*)')
    .eq('id', id)
    .single();

  if (!order) notFound();
  if (order.customer_id !== user.id && profile?.role !== 'admin') {
    redirect('/orders');
  }

  let partnerInfo = null;
  if (order.delivery_partner_id) {
    const { data: dp } = await supabase
      .from('delivery_partners')
      .select('id, vehicle_type, vehicle_number, profile:profiles(full_name, phone)')
      .eq('id', order.delivery_partner_id)
      .single();
    partnerInfo = dp || null;
  }

  const { settings } = await getBusinessSettings();

  return (
    <OrderTrackingClient
      initialOrder={order}
      partnerInfo={partnerInfo}
      cancellationAllowedUntil={settings?.cancellation_allowed_until || 'placed'}
    />
  );
}
