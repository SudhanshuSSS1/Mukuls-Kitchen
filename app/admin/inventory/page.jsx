import { createAdminClient, createClient } from '@/lib/supabase/server';
import { InventoryManager } from '@/components/admin/InventoryManager';

export const dynamic = 'force-dynamic';

export default async function AdminInventoryPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: ingredients }, { data: transactions }] = await Promise.all([
    db.from('ingredients').select('*').order('name', { ascending: true }),
    db
      .from('inventory_transactions')
      .select('*, ingredient:ingredients(name, unit)')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  return (
    <InventoryManager
      initialIngredients={ingredients || []}
      initialTransactions={transactions || []}
    />
  );
}
