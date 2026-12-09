import { createAdminClient, createClient } from '@/lib/supabase/server';
import { CustomersManager } from '@/components/admin/CustomersManager';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: profiles }, { data: orders }] = await Promise.all([
    db
      .from('profiles')
      .select('*')
      .eq('role', 'customer')
      .order('created_at', { ascending: false }),
    db
      .from('orders')
      .select('id, order_number, customer_id, total_amount, status, created_at')
      .order('created_at', { ascending: false }),
  ]);

  const enriched = (profiles || []).map((p) => {
    const custOrders = (orders || []).filter((o) => o.customer_id === p.id);
    const totalSpent = custOrders
      .filter((o) => o.status !== 'cancelled' && o.status !== 'rejected')
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
    return {
      ...p,
      orderCount: custOrders.length,
      totalSpent,
      orders: custOrders,
    };
  });

  return <CustomersManager initialCustomers={enriched} />;
}
