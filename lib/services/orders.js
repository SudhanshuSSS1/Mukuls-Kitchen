import { VALID_ORDER_TRANSITIONS, ORDER_STATUS_LABELS } from '@/lib/utils';
import { createNotification } from '@/lib/services/notifications';

const STATUS_TIMESTAMP_FIELD = {
  accepted: 'accepted_at',
  preparing: 'preparing_at',
  ready_for_pickup: 'ready_at',
  out_for_delivery: 'out_for_delivery_at',
  delivered: 'delivered_at',
  cancelled: 'cancelled_at',
};

export async function transitionOrderStatus({
  db,
  orderId,
  newStatus,
  actorId,
  notes = null,
  rejectionReason = null,
  cancellationReason = null,
}) {
  const { data: order, error: fetchError } = await db
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single();

  if (fetchError || !order) {
    throw new Error('Order not found.');
  }

  if (order.status === newStatus) {
    return order;
  }

  const allowed = VALID_ORDER_TRANSITIONS[order.status] || [];
  if (!allowed.includes(newStatus)) {
    throw new Error(
      `Invalid status transition from "${order.status}" to "${newStatus}".`
    );
  }

  const updatePayload = {
    status: newStatus,
  };

  const tsField = STATUS_TIMESTAMP_FIELD[newStatus];
  if (tsField) {
    updatePayload[tsField] = new Date().toISOString();
  }
  if (newStatus === 'rejected' && rejectionReason) {
    updatePayload.rejection_reason = rejectionReason;
  }
  if (newStatus === 'cancelled' && cancellationReason) {
    updatePayload.cancellation_reason = cancellationReason;
  }

  const { data: updatedOrder, error: updateError } = await db
    .from('orders')
    .update(updatePayload)
    .eq('id', orderId)
    .select()
    .single();

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update order status.');
  }

  await db.from('order_status_history').insert({
    order_id: orderId,
    old_status: order.status,
    new_status: newStatus,
    changed_by: actorId,
    notes: notes || rejectionReason || cancellationReason || null,
  });

  // Check inventory deduction rules from business_settings
  const { data: settings } = await db
    .from('business_settings')
    .select('inventory_deduct_on_status')
    .limit(1)
    .single();

  const deductTrigger = settings?.inventory_deduct_on_status || 'accepted';
  if (newStatus === deductTrigger) {
    await db.rpc('deduct_inventory_for_order', {
      p_order_id: orderId,
      p_actor_id: actorId,
    });
  }

  if (newStatus === 'cancelled' || newStatus === 'rejected') {
    await db.rpc('reverse_inventory_for_order', {
      p_order_id: orderId,
      p_actor_id: actorId,
    });
  }

  // Notify customer
  const label = ORDER_STATUS_LABELS[newStatus] || newStatus;
  await createNotification({
    userId: order.customer_id,
    roleTarget: 'customer',
    title: `Order ${order.order_number}: ${label}`,
    message:
      newStatus === 'rejected' && rejectionReason
        ? `Your order was rejected: ${rejectionReason}`
        : `Your order status has been updated to ${label}.`,
    type: 'order_status',
    referenceId: order.id,
  });

  return updatedOrder;
}
