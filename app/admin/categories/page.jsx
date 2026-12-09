import { createAdminClient, createClient } from '@/lib/supabase/server';
import { CategoriesManager } from '@/components/admin/CategoriesManager';

export const dynamic = 'force-dynamic';

export default async function AdminCategoriesPage() {
  const db = createAdminClient() || (await createClient());
  const { data: categories } = await db
    .from('categories')
    .select('*')
    .order('display_order', { ascending: true });

  return <CategoriesManager initialCategories={categories || []} />;
}
