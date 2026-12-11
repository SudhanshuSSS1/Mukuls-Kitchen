import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

export async function updateSession(request) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes('your-project-id')) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Protected customer routes
  const isCustomerProtected =
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/orders');

  // Protected admin routes (exclude /admin/login if any, though we use /login)
  const isAdminRoute = pathname.startsWith('/admin');

  // Protected delivery partner routes (exclude /delivery/login)
  const isDeliveryRoute =
    pathname.startsWith('/delivery') && !pathname.startsWith('/delivery/login');

  if (!user && (isCustomerProtected || isAdminRoute || isDeliveryRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = isDeliveryRoute ? '/delivery/login' : '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (isAdminRoute || isDeliveryRoute)) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single();

    if (!profile || !profile.is_active) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      return NextResponse.redirect(loginUrl);
    }

    const configuredOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const isOwnerEmail =
      Boolean(configuredOwnerEmail) &&
      user.email?.toLowerCase() === configuredOwnerEmail;

    if (isAdminRoute && profile.role !== 'admin' && !isOwnerEmail) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      return NextResponse.redirect(homeUrl);
    }

    if (
      isDeliveryRoute &&
      profile.role !== 'delivery_partner' &&
      profile.role !== 'admin'
    ) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      return NextResponse.redirect(homeUrl);
    }
  }

  return supabaseResponse;
}
