import { createAdminClient, createClient } from '@/lib/supabase/server';
import { OrdersManager } from '@/components/admin/OrdersManager';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: orders }, { data: partners }] = await Promise.all([
    db
      .from('orders')
      .select(
        `
        *,
        items:order_items(*)
      `
      )
      .order('created_at', { ascending: false })
      .limit(100),
    db
      .from('delivery_partners')
      .select('*, profile:profiles(full_name, phone)')
      .order('created_at', { ascending: false }),
  ]);

  return <OrdersManager initialOrders={orders || []} partners={partners || []} />;
}
