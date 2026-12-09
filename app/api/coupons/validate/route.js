import { NextResponse } from 'next/server';
import { getCurrentUserWithProfile } from '@/lib/services/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { calculateOrderPricing } from '@/lib/services/pricing';

export async function POST(request) {
  try {
    const body = await request.json();
    const { items = [], order_type = 'delivery', coupon_code = '', delivery_pincode = '' } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty.' }, { status: 400 });
    }

    const { user, supabase } = await getCurrentUserWithProfile();
    const db = createAdminClient() || supabase;
    if (!db) {
      return NextResponse.json({ error: 'Database not configured.' }, { status: 500 });
    }

    const result = await calculateOrderPricing({
      db,
      items,
      orderType: order_type,
      couponCode: coupon_code,
      userId: user?.id || null,
      deliveryPincode: delivery_pincode,
    });

    return NextResponse.json({
      pricing: result.pricing,
      coupon: result.validatedCoupon
        ? {
            id: result.validatedCoupon.id,
            code: result.validatedCoupon.code,
            description: result.validatedCoupon.description,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Unable to validate pricing/coupon.' },
      { status: 400 }
    );
  }
}
