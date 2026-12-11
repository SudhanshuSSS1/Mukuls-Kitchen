import { createClient, createAdminClient, isSupabaseConfigured } from '@/lib/supabase/server';

export async function getCurrentUserWithProfile() {
  if (!isSupabaseConfigured()) {
    return { user: null, profile: null, supabase: null, configured: false };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { user: null, profile: null, supabase: null, configured: false };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, profile: null, supabase, configured: true };
  }

  let { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  const configuredOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (
    configuredOwnerEmail &&
    user.email?.toLowerCase() === configuredOwnerEmail &&
    profile &&
    profile.role !== 'admin'
  ) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data: updatedProfile } = await adminClient
        .from('profiles')
        .update({ role: 'admin', is_active: true })
        .eq('id', user.id)
        .select('*')
        .single();
      if (updatedProfile) {
        profile = updatedProfile;
      }
    }
  }

  return { user, profile: profile || null, supabase, configured: true };
}

export async function requireUser() {
  const ctx = await getCurrentUserWithProfile();
  if (!ctx.configured) {
    throw new Error('Supabase is not configured. Check .env.local.');
  }
  if (!ctx.user || !ctx.profile || !ctx.profile.is_active) {
    throw new Error('Unauthorized: Please sign in to continue.');
  }
  return { ...ctx, adminClient: createAdminClient() };
}

export async function requireAdmin() {
  const ctx = await requireUser();
  if (ctx.profile.role !== 'admin') {
    throw new Error('Forbidden: Admin access required.');
  }
  return ctx;
}

export async function requireDeliveryPartner() {
  const ctx = await requireUser();
  if (ctx.profile.role !== 'delivery_partner' && ctx.profile.role !== 'admin') {
    throw new Error('Forbidden: Delivery partner access required.');
  }
  const db = ctx.adminClient || ctx.supabase;
  const { data: partner } = await db
    .from('delivery_partners')
    .select('*')
    .eq('user_id', ctx.user.id)
    .single();

  if (!partner && ctx.profile.role !== 'admin') {
    throw new Error('Delivery partner profile not found.');
  }
  return { ...ctx, partner };
}
