import { createAdminClient, createClient } from '@/lib/supabase/server';
import { CouponsManager } from '@/components/admin/CouponsManager';

export const dynamic = 'force-dynamic';

export default async function AdminCouponsPage() {
  const db = createAdminClient() || (await createClient());
  const { data: coupons } = await db
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false });

  return <CouponsManager initialCoupons={coupons || []} />;
}
