'use server';

import { revalidatePath } from 'next/cache';
import { requireDeliveryPartner } from '@/lib/services/auth';
import { transitionOrderStatus } from '@/lib/services/orders';
import { createNotification } from '@/lib/services/notifications';
import { VALID_DELIVERY_TRANSITIONS } from '@/lib/utils';

export async function togglePartnerAvailabilityAction(isAvailable) {
  const { partner, adminClient, supabase } = await requireDeliveryPartner();
  if (!partner) throw new Error('Delivery partner record not found.');
  const db = adminClient || supabase;

  const { error } = await db
    .from('delivery_partners')
    .update({ is_available: isAvailable })
    .eq('id', partner.id);

  if (error) throw new Error(error.message);
  revalidatePath('/delivery/dashboard');
  return { success: true };
}

export async function updateDeliveryStatusAction({
  deliveryId,
  newStatus,
  notes = '',
  failureReason = '',
  codCollected = false,
}) {
  const { user, profile, partner, adminClient, supabase } = await requireDeliveryPartner();
  const db = adminClient || supabase;

  const { data: delivery, error: dErr } = await db
    .from('deliveries')
    .select('*, order:orders(*)')
    .eq('id', deliveryId)
    .single();

  if (dErr || !delivery) throw new Error('Delivery record not found.');

  if (profile.role !== 'admin' && delivery.delivery_partner_id !== partner?.id) {
    throw new Error('Forbidden: This delivery is not assigned to your account.');
  }

  const allowed = VALID_DELIVERY_TRANSITIONS[delivery.status] || [];
  if (!allowed.includes(newStatus)) {
    throw new Error(`Cannot change delivery status from "${delivery.status}" to "${newStatus}".`);
  }

  const nowIso = new Date().toISOString();
  const updateFields = {
    status: newStatus,
    notes: notes || delivery.notes,
  };

  if (newStatus === 'accepted') updateFields.accepted_at = nowIso;
  if (newStatus === 'picked_up') updateFields.picked_up_at = nowIso;
  if (newStatus === 'out_for_delivery') updateFields.out_for_delivery_at = nowIso;
  if (newStatus === 'delivered') updateFields.delivered_at = nowIso;
  if (newStatus === 'failed') updateFields.failure_reason = failureReason || 'Delivery failed';

  const { data: updatedDelivery, error: upErr } = await db
    .from('deliveries')
    .update(updateFields)
    .eq('id', deliveryId)
    .select()
    .single();

  if (upErr) throw new Error(upErr.message);

  // Sync parent order status when picked up / out for delivery / delivered
  const order = delivery.order;
  if (order) {
    if (newStatus === 'out_for_delivery' && order.status === 'ready_for_pickup') {
      await transitionOrderStatus({
        db,
        orderId: order.id,
        newStatus: 'out_for_delivery',
        actorId: user.id,
        notes: 'Delivery partner is out for delivery',
      });
    } else if (newStatus === 'delivered') {
      if (order.status === 'ready_for_pickup' || order.status === 'out_for_delivery') {
        await transitionOrderStatus({
          db,
          orderId: order.id,
          newStatus: 'delivered',
          actorId: user.id,
          notes: 'Delivered by partner',
        });
      }

      if (delivery.delivery_partner_id) {
        const { data: dp } = await db
          .from('delivery_partners')
          .select('total_deliveries')
          .eq('id', delivery.delivery_partner_id)
          .single();
        await db
          .from('delivery_partners')
          .update({ total_deliveries: (dp?.total_deliveries || 0) + 1 })
          .eq('id', delivery.delivery_partner_id);
      }

      if (order.payment_method === 'cod' && codCollected) {
        await db
          .from('orders')
          .update({ payment_status: 'paid' })
          .eq('id', order.id);
        await db
          .from('payments')
          .update({
            status: 'captured',
            collected_by: user.id,
            collected_at: nowIso,
          })
          .eq('order_id', order.id);
      }
    }

    await createNotification({
      roleTarget: 'admin',
      title: `Delivery ${newStatus.replace(/_/g, ' ')}: ${order.order_number}`,
      message: `Delivery status updated to ${newStatus.replace(/_/g, ' ')} by rider.`,
      type: 'delivery_update',
      referenceId: order.id,
    });
  }

  revalidatePath('/delivery/dashboard');
  revalidatePath('/delivery/orders');
  revalidatePath('/admin/orders');
  return updatedDelivery;
}
