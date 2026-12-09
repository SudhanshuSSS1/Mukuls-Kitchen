import { createAdminClient, createClient } from '@/lib/supabase/server';
import { DeliveryPartnersManager } from '@/components/admin/DeliveryPartnersManager';

export const dynamic = 'force-dynamic';

export default async function AdminDeliveryPage() {
  const db = createAdminClient() || (await createClient());
  const { data: partners } = await db
    .from('delivery_partners')
    .select('*, profile:profiles(full_name, email, phone)')
    .order('created_at', { ascending: false });

  return <DeliveryPartnersManager initialPartners={partners || []} />;
}
