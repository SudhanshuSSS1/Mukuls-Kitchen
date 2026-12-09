import { createClient, isSupabaseConfigured } from '@/lib/supabase/server';

const DEFAULT_SETTINGS = {
  brand_name: 'Mukuls Kitchen',
  tagline: 'Chef-Crafted Comfort Food, Delivered Piping Hot.',
  logo_url: null,
  banner_url:
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1400&auto=format&fit=crop&q=80',
  address: ' Greenfield 3 & 4 is Behind Babasaheb Kedar Sutgirni, Opposite D-Mart, Hingna Road, Wanadongri, Nagpur, Maharashtra 441110',
  city: 'Nagpur',
  pincode: '441110',
  phone: '+918999416095',
  whatsapp_number: '+918999416095',
  email: 'orders@mycloudkitchen.example',
  opening_hours: '10:00',
  closing_hours: '23:00',
  is_open: true,
  delivery_charge: 40,
  free_delivery_above: 499,
  min_order_value: 149,
  tax_percentage: 5,
  serviceable_pincodes: ['560034', '560038', '560047', '560095', '560102'],
  delivery_radius_km: 8,
  pickup_enabled: true,
  auto_accept_orders: false,
  inventory_deduct_on_status: 'accepted',
  cancellation_allowed_until: 'placed',
  social_links: { instagram: '', facebook: '', twitter: '' },
};

export async function getBusinessSettings() {
  if (!isSupabaseConfigured()) {
    return { settings: DEFAULT_SETTINGS, configured: false };
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from('business_settings')
    .select('*')
    .limit(1)
    .single();

  return {
    settings: data || DEFAULT_SETTINGS,
    configured: true,
  };
}

export async function getActiveCategories() {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true });
  return data || [];
}

export async function getMenuProducts({
  categorySlug = '',
  search = '',
  vegOnly = '',
  sort = 'popular',
  maxPrice = null,
} = {}) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();

  let query = supabase
    .from('products')
    .select(
      `
      *,
      category:categories(id, name, slug),
      images:product_images(id, image_url, alt_text, is_primary, display_order),
      variants:product_variants(id, name, price_delta, is_available, display_order),
      customizations:product_customizations(id, group_name, option_name, price_delta, is_required, max_select, is_available)
    `
    );

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  if (vegOnly === 'veg') {
    query = query.eq('is_veg', true);
  } else if (vegOnly === 'non-veg') {
    query = query.eq('is_veg', false);
  }

  if (maxPrice) {
    query = query.lte('price', Number(maxPrice));
  }

  if (sort === 'price_asc') {
    query = query.order('price', { ascending: true });
  } else if (sort === 'price_desc') {
    query = query.order('price', { ascending: false });
  } else {
    query = query.order('popularity_score', { ascending: false });
  }

  const { data } = await query;
  let list = data || [];

  if (categorySlug) {
    list = list.filter((p) => p.category?.slug === categorySlug);
  }

  return list;
}

export async function getProductBySlug(slug) {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from('products')
    .select(
      `
      *,
      category:categories(id, name, slug),
      images:product_images(id, image_url, alt_text, is_primary, display_order),
      variants:product_variants(id, name, price_delta, is_available, display_order),
      customizations:product_customizations(id, group_name, option_name, price_delta, is_required, max_select, is_available),
      reviews:reviews(id, rating, comment, created_at, user:profiles(full_name))
    `
    )
    .eq('slug', slug)
    .single();

  return data || null;
}

export async function getLatestReviews(limit = 6) {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from('reviews')
    .select(
      `
      id, rating, comment, created_at,
      user:profiles(full_name),
      product:products(name, slug)
    `
    )
    .eq('is_approved', true)
    .order('created_at', { ascending: false })
    .limit(limit);

  return data || [];
}
