import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/services/auth';
import { verifyRazorpayPaymentSignature } from '@/lib/services/razorpay';
import { transitionOrderStatus } from '@/lib/services/orders';
import { createNotification } from '@/lib/services/notifications';

export async function POST(request) {
  try {
    const { user, adminClient, supabase } = await requireUser();
    const db = adminClient || supabase;
    const {
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = await request.json();

    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: 'Missing required payment verification fields.' },
        { status: 400 }
      );
    }

    const isValid = verifyRazorpayPaymentSignature({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    if (!isValid) {
      await db
        .from('payments')
        .update({ status: 'failed', failure_reason: 'Signature verification failed' })
        .eq('order_id', orderId)
        .eq('provider_order_id', razorpay_order_id);

      await db
        .from('orders')
        .update({ payment_status: 'failed' })
        .eq('id', orderId);

      await createNotification({
        roleTarget: 'admin',
        title: 'Payment Verification Failed',
        message: `Invalid Razorpay signature received for order ID ${orderId}.`,
        type: 'payment_failed',
        referenceId: orderId,
      });

      return NextResponse.json(
        { error: 'Invalid payment signature.' },
        { status: 400 }
      );
    }

    // Prevent duplicate payment processing
    const { data: existingPayment } = await db
      .from('payments')
      .select('*')
      .eq('order_id', orderId)
      .eq('provider_order_id', razorpay_order_id)
      .single();

    if (!existingPayment) {
      return NextResponse.json({ error: 'Payment record not found.' }, { status: 404 });
    }

    if (existingPayment.status === 'captured') {
      return NextResponse.json({ verified: true, duplicate: true });
    }

    await db
      .from('payments')
      .update({
        status: 'captured',
        provider_payment_id: razorpay_payment_id,
        provider_signature: razorpay_signature,
      })
      .eq('id', existingPayment.id);

    const { data: order } = await db
      .from('orders')
      .update({ payment_status: 'paid' })
      .eq('id', orderId)
      .eq('customer_id', user.id)
      .select()
      .single();

    // Auto-accept if configured
    const { data: settings } = await db
      .from('business_settings')
      .select('auto_accept_orders')
      .limit(1)
      .single();

    if (order && settings?.auto_accept_orders && order.status === 'placed') {
      await transitionOrderStatus({
        db,
        orderId: order.id,
        newStatus: 'accepted',
        actorId: user.id,
        notes: 'Auto-accepted after online payment verification',
      });
    }

    // Clear customer cart
    const { data: userCart } = await db
      .from('carts')
      .select('id')
      .eq('user_id', user.id)
      .single();
    if (userCart) {
      await db.from('cart_items').delete().eq('cart_id', userCart.id);
      await db.from('carts').update({ coupon_code: null }).eq('id', userCart.id);
    }

    return NextResponse.json({ verified: true, orderId });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Payment verification failed.' },
      { status: 400 }
    );
  }
}
