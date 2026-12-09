import { createAdminClient, createClient } from '@/lib/supabase/server';
import { ProductsManager } from '@/components/admin/ProductsManager';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  const db = createAdminClient() || (await createClient());

  const [{ data: products }, { data: categories }, { data: ingredients }] = await Promise.all([
    db
      .from('products')
      .select(
        `
        *,
        category:categories(id, name),
        images:product_images(id, image_url, is_primary),
        variants:product_variants(id, name, price_delta, is_available),
        customizations:product_customizations(id, group_name, option_name, price_delta),
        recipes:recipes(id, ingredient_id, quantity_required)
      `
      )
      .order('created_at', { ascending: false }),
    db.from('categories').select('id, name').order('display_order', { ascending: true }),
    db.from('ingredients').select('id, name, unit').order('name', { ascending: true }),
  ]);

  return (
    <ProductsManager
      initialProducts={products || []}
      categories={categories || []}
      ingredients={ingredients || []}
    />
  );
}
