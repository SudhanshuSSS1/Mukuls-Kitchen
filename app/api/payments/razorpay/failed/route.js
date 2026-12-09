import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/services/auth';
import { createNotification } from '@/lib/services/notifications';

export async function POST(request) {
  try {
    const { user, adminClient, supabase } = await requireUser();
    const db = adminClient || supabase;
    const { orderId, reason } = await request.json();

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID required' }, { status: 400 });
    }

    const { data: order } = await db
      .from('orders')
      .select('id, order_number, customer_id')
      .eq('id', orderId)
      .eq('customer_id', user.id)
      .single();

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    await db
      .from('orders')
      .update({ payment_status: 'failed' })
      .eq('id', orderId);

    await db
      .from('payments')
      .update({
        status: 'failed',
        failure_reason: reason || 'Payment cancelled or failed on checkout',
      })
      .eq('order_id', orderId);

    await createNotification({
      roleTarget: 'admin',
      title: `Payment Failed: ${order.order_number}`,
      message: reason || 'Customer payment failed on checkout.',
      type: 'payment_failed',
      referenceId: order.id,
    });

    return NextResponse.json({ recorded: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
