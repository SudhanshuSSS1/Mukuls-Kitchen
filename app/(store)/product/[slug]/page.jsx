import { notFound } from 'next/navigation';
import { getProductBySlug, getMenuProducts } from '@/lib/data/store';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { ProductDetailClient } from '@/components/store/ProductDetailClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: 'Dish Not Found' };
  return {
    title: product.name,
    description: product.description || `Order ${product.name} fresh from our cloud kitchen.`,
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const allCategoryProducts = await getMenuProducts({
    categorySlug: product.category?.slug || '',
  });
  const related = allCategoryProducts.filter((p) => p.id !== product.id).slice(0, 4);

  let initialWishlisted = false;
  const { user, supabase } = await getCurrentUserWithProfile();
  if (user && supabase) {
    const { data: wishlist } = await supabase
      .from('wishlists')
      .select('id')
      .eq('user_id', user.id)
      .single();
    if (wishlist) {
      const { data: item } = await supabase
        .from('wishlist_items')
        .select('id')
        .eq('wishlist_id', wishlist.id)
        .eq('product_id', product.id)
        .single();
      initialWishlisted = Boolean(item);
    }
  }

  return (
    <ProductDetailClient
      product={product}
      related={related}
      initialWishlisted={initialWishlisted}
    />
  );
}
