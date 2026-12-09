import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/services/auth';
import { calculateOrderPricing } from '@/lib/services/pricing';
import { createRazorpayOrder, isRazorpayConfigured } from '@/lib/services/razorpay';
import { createNotification } from '@/lib/services/notifications';
import { transitionOrderStatus } from '@/lib/services/orders';
import { generateOrderNumber } from '@/lib/utils';
import { checkoutOrderSchema } from '@/lib/validations/schemas';

export async function POST(request) {
  try {
    const { user, adminClient, supabase } = await requireUser();
    const db = adminClient || supabase;
    const body = await request.json();
    const parsed = checkoutOrderSchema.parse(body);

    if (parsed.order_type === 'delivery' && !parsed.delivery_address) {
      return NextResponse.json(
        { error: 'Delivery address is required for delivery orders.' },
        { status: 400 }
      );
    }

    // Prevent duplicate order submissions via idempotency_key
    const { data: existingOrder } = await db
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('idempotency_key', parsed.idempotency_key)
      .eq('customer_id', user.id)
      .single();

    if (existingOrder) {
      return NextResponse.json({ order: existingOrder, duplicate: true });
    }

    const isOnlinePayment = ['upi', 'debit_card', 'credit_card'].includes(parsed.payment_method);
    if (isOnlinePayment && !isRazorpayConfigured()) {
      return NextResponse.json(
        {
          error:
            'Online payments (Razorpay) are not configured yet. Please configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET or select Cash on Delivery.',
          code: 'RAZORPAY_NOT_CONFIGURED',
        },
        { status: 400 }
      );
    }

    // Server-authoritative pricing & availability validation
    const { settings, resolvedItems, validatedCoupon, pricing } = await calculateOrderPricing({
      db,
      items: parsed.items,
      orderType: parsed.order_type,
      couponCode: parsed.coupon_code,
      userId: user.id,
      deliveryPincode: parsed.delivery_address?.pincode || '',
    });

    const orderNumber = generateOrderNumber();

    // If online payment, create Razorpay order on server BEFORE finalizing order
    let razorpayOrder = null;
    if (isOnlinePayment) {
      razorpayOrder = await createRazorpayOrder({
        amountInRupees: pricing.total_amount,
        receipt: orderNumber,
        notes: {
          order_number: orderNumber,
          customer_id: user.id,
        },
      });
    }

    const { data: createdOrder, error: orderErr } = await db
      .from('orders')
      .insert({
        order_number: orderNumber,
        idempotency_key: parsed.idempotency_key,
        customer_id: user.id,
        order_type: parsed.order_type,
        status: 'placed',
        payment_method: parsed.payment_method,
        payment_status: 'pending',
        subtotal: pricing.subtotal,
        discount_amount: pricing.discount_amount,
        delivery_charge: pricing.delivery_charge,
        tax_amount: pricing.tax_amount,
        total_amount: pricing.total_amount,
        coupon_id: validatedCoupon?.id || null,
        coupon_code: validatedCoupon?.code || null,
        customer_name: parsed.customer_name,
        customer_phone: parsed.customer_phone,
        delivery_address: parsed.order_type === 'delivery' ? parsed.delivery_address : null,
        delivery_instructions: parsed.delivery_instructions || null,
      })
      .select()
      .single();

    if (orderErr) {
      throw new Error(orderErr.message);
    }

    // Snapshot historical order items
    await db.from('order_items').insert(
      resolvedItems.map((item) => ({
        order_id: createdOrder.id,
        ...item,
      }))
    );

    // Initial order status history
    await db.from('order_status_history').insert({
      order_id: createdOrder.id,
      old_status: null,
      new_status: 'placed',
      changed_by: user.id,
      notes: 'Order placed by customer',
    });

    // Create payment record (remains pending until Razorpay verified or COD collected)
    const { data: paymentRow } = await db
      .from('payments')
      .insert({
        order_id: createdOrder.id,
        customer_id: user.id,
        payment_method: parsed.payment_method,
        provider: isOnlinePayment ? 'razorpay' : 'cod',
        provider_order_id: razorpayOrder?.id || null,
        amount: pricing.total_amount,
        currency: 'INR',
        status: 'pending',
      })
      .select()
      .single();

    // Record coupon usage if applied
    if (validatedCoupon) {
      await db.from('coupon_usages').insert({
        coupon_id: validatedCoupon.id,
        user_id: user.id,
        order_id: createdOrder.id,
        discount_applied: pricing.discount_amount,
      });

      await db
        .from('coupons')
        .update({ times_used: (validatedCoupon.times_used || 0) + 1 })
        .eq('id', validatedCoupon.id);
    }

    // Increment popularity scores for ordered items
    for (const item of resolvedItems) {
      const { data: prod } = await db
        .from('products')
        .select('popularity_score')
        .eq('id', item.product_id)
        .single();
      if (prod) {
        await db
          .from('products')
          .update({ popularity_score: (prod.popularity_score || 0) + item.quantity })
          .eq('id', item.product_id);
      }
    }

    // Deduct inventory if configured for 'placed'
    if (settings.inventory_deduct_on_status === 'placed') {
      await db.rpc('deduct_inventory_for_order', {
        p_order_id: createdOrder.id,
        p_actor_id: user.id,
      });
    }

    // For COD orders, auto-accept if configured; clear cart now.
    // For online payments, cart clears & auto-accept runs after verification.
    if (!isOnlinePayment) {
      if (settings.auto_accept_orders) {
        await transitionOrderStatus({
          db,
          orderId: createdOrder.id,
          newStatus: 'accepted',
          actorId: user.id,
          notes: 'Auto-accepted per kitchen settings',
        });
      }

      const { data: userCart } = await db
        .from('carts')
        .select('id')
        .eq('user_id', user.id)
        .single();
      if (userCart) {
        await db.from('cart_items').delete().eq('cart_id', userCart.id);
        await db.from('carts').update({ coupon_code: null }).eq('id', userCart.id);
      }
    }

    // Notify Admin & Customer
    await createNotification({
      roleTarget: 'admin',
      title: `New Order: ${orderNumber}`,
      message: `${parsed.customer_name} placed a ${parsed.order_type} order worth ₹${pricing.total_amount.toFixed(2)} (${parsed.payment_method.toUpperCase()}).`,
      type: 'new_order',
      referenceId: createdOrder.id,
    });

    await createNotification({
      userId: user.id,
      roleTarget: 'customer',
      title: `Order Placed: ${orderNumber}`,
      message: isOnlinePayment
        ? 'Complete your payment to confirm your order.'
        : 'Thank you! Your order has been sent to the kitchen.',
      type: 'order_status',
      referenceId: createdOrder.id,
    });

    return NextResponse.json({
      order: createdOrder,
      payment: paymentRow,
      razorpay: razorpayOrder
        ? {
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
          }
        : null,
    });
  } catch (err) {
    const status = err.message?.startsWith('Unauthorized') ? 401 : 400;
    return NextResponse.json(
      { error: err.message || 'Failed to place order.' },
      { status }
    );
  }
}
