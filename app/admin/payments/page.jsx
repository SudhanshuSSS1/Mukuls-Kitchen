import { createAdminClient, createClient } from '@/lib/supabase/server';
import { PaymentsManager } from '@/components/admin/PaymentsManager';

export const dynamic = 'force-dynamic';

export default async function AdminPaymentsPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: payments }, { data: refunds }] = await Promise.all([
    db
      .from('payments')
      .select('*, order:orders(order_number, customer_name)')
      .order('created_at', { ascending: false }),
    db
      .from('refunds')
      .select('*, order:orders(order_number)')
      .order('created_at', { ascending: false }),
  ]);

  return <PaymentsManager initialPayments={payments || []} initialRefunds={refunds || []} />;
}
