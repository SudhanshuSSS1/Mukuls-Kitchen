import { redirect } from 'next/navigation';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { AccountClient } from '@/components/store/AccountClient';

export const dynamic = 'force-dynamic';

export default async function AccountPage({ searchParams }) {
  const params = await searchParams;
  const { user, profile, supabase } = await getCurrentUserWithProfile();
  if (!user) redirect('/login?next=/account');

  const [{ data: addresses }, { data: wishlist }] = await Promise.all([
    supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }),
    supabase
      .from('wishlists')
      .select('id, items:wishlist_items(id, product_id, product:products(id, name, slug, price, discount_price))')
      .eq('user_id', user.id)
      .single(),
  ]);

  return (
    <AccountClient
      profile={profile}
      initialAddresses={addresses || []}
      initialWishlist={wishlist?.items || []}
      initialTab={params?.tab || 'profile'}
    />
  );
}
