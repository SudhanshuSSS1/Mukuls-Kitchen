import { getActiveCategories, getMenuProducts } from '@/lib/data/store';
import { MenuClient } from '@/components/store/MenuClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Food Menu',
  description: 'Browse all dishes, starters, biryanis, pizzas, burgers, desserts, and beverages.',
};

export default async function MenuPage({ searchParams }) {
  const params = await searchParams;
  const [categories, products] = await Promise.all([
    getActiveCategories(),
    getMenuProducts(),
  ]);

  return (
    <MenuClient
      initialProducts={products}
      categories={categories}
      initialCategory={params?.category || ''}
      initialQuery={params?.q || ''}
    />
  );
}
