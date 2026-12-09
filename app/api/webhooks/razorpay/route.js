import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyRazorpayWebhookSignature } from '@/lib/services/razorpay';
import { createNotification } from '@/lib/services/notifications';

export async function POST(request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');

    if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }

    const adminClient = createAdminClient();
    if (!adminClient) {
      return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const paymentEntity = payload?.payload?.payment?.entity;

    if (event === 'payment.captured' && paymentEntity) {
      const providerOrderId = paymentEntity.order_id;
      const providerPaymentId = paymentEntity.id;

      const { data: payment } = await adminClient
        .from('payments')
        .select('*')
        .eq('provider_order_id', providerOrderId)
        .single();

      if (payment && payment.status !== 'captured') {
        await adminClient
          .from('payments')
          .update({
            status: 'captured',
            provider_payment_id: providerPaymentId,
            raw_payload: payload,
          })
          .eq('id', payment.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'paid' })
          .eq('id', payment.order_id);
      }
    } else if (event === 'payment.failed' && paymentEntity) {
      const providerOrderId = paymentEntity.order_id;
      const { data: payment } = await adminClient
        .from('payments')
        .select('*')
        .eq('provider_order_id', providerOrderId)
        .single();

      if (payment && payment.status !== 'captured') {
        await adminClient
          .from('payments')
          .update({
            status: 'failed',
            failure_reason: paymentEntity.error_description || 'Payment failed',
            raw_payload: payload,
          })
          .eq('id', payment.id);

        await adminClient
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('id', payment.order_id);

        await createNotification({
          roleTarget: 'admin',
          title: 'Razorpay Payment Failed (Webhook)',
          message: paymentEntity.error_description || 'Online payment failed.',
          type: 'payment_failed',
          referenceId: payment.order_id,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
