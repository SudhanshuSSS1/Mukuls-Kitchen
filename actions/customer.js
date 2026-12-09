'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/services/auth';
import { transitionOrderStatus } from '@/lib/services/orders';
import { createNotification } from '@/lib/services/notifications';
import { addressSchema } from '@/lib/validations/schemas';

export async function updateProfileAction({ full_name, phone }) {
  const { user, supabase } = await requireUser();
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: String(full_name || '').trim(), phone: String(phone || '').trim() })
    .eq('id', user.id);

  if (error) throw new Error(error.message);
  revalidatePath('/account');
  return { success: true };
}

export async function upsertAddressAction(payload) {
  const { user, supabase } = await requireUser();
  const parsed = addressSchema.parse(payload);

  if (parsed.is_default) {
    await supabase
      .from('addresses')
      .update({ is_default: false })
      .eq('user_id', user.id);
  }

  if (payload.id) {
    const { data, error } = await supabase
      .from('addresses')
      .update(parsed)
      .eq('id', payload.id)
      .eq('user_id', user.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/account');
    revalidatePath('/checkout');
    return data;
  } else {
    const { data, error } = await supabase
      .from('addresses')
      .insert({ ...parsed, user_id: user.id })
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/account');
    revalidatePath('/checkout');
    return data;
  }
}

export async function deleteAddressAction(addressId) {
  const { user, supabase } = await requireUser();
  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', user.id);
  if (error) throw new Error(error.message);
  revalidatePath('/account');
  revalidatePath('/checkout');
  return { success: true };
}

export async function toggleWishlistAction(productId) {
  const { user, supabase } = await requireUser();

  let { data: wishlist } = await supabase
    .from('wishlists')
    .select('id')
    .eq('user_id', user.id)
    .single();

  if (!wishlist) {
    const { data: created } = await supabase
      .from('wishlists')
      .insert({ user_id: user.id })
      .select('id')
      .single();
    wishlist = created;
  }

  const { data: existing } = await supabase
    .from('wishlist_items')
    .select('id')
    .eq('wishlist_id', wishlist.id)
    .eq('product_id', productId)
    .single();

  if (existing) {
    await supabase.from('wishlist_items').delete().eq('id', existing.id);
    revalidatePath('/account');
    return { wishlisted: false };
  } else {
    await supabase
      .from('wishlist_items')
      .insert({ wishlist_id: wishlist.id, product_id: productId });
    revalidatePath('/account');
    return { wishlisted: true };
  }
}

export async function cancelOwnOrderAction({ orderId, reason }) {
  const { user, adminClient, supabase } = await requireUser();
  const db = adminClient || supabase;

  const { data: order } = await db
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .eq('customer_id', user.id)
    .single();

  if (!order) {
    throw new Error('Order not found.');
  }

  const { data: settings } = await db
    .from('business_settings')
    .select('cancellation_allowed_until')
    .limit(1)
    .single();

  const allowedUntil = settings?.cancellation_allowed_until || 'placed';
  const cancellableStatuses =
    allowedUntil === 'accepted' ? ['placed', 'accepted'] : ['placed'];

  if (!cancellableStatuses.includes(order.status)) {
    throw new Error(
      `Order cannot be cancelled once it is "${order.status}". Please contact the kitchen.`
    );
  }

  const updated = await transitionOrderStatus({
    db,
    orderId,
    newStatus: 'cancelled',
    actorId: user.id,
    cancellationReason: reason || 'Cancelled by customer',
  });

  await createNotification({
    roleTarget: 'admin',
    title: `Order Cancelled: ${order.order_number}`,
    message: `Customer cancelled order ${order.order_number}. Reason: ${reason || 'N/A'}`,
    type: 'order_cancelled',
    referenceId: order.id,
  });

  revalidatePath(`/orders/${orderId}`);
  revalidatePath('/orders');
  return updated;
}

export async function submitReviewAction({ productId, orderId = null, rating, comment }) {
  const { user, supabase } = await requireUser();
  const numRating = Number(rating);
  if (numRating < 1 || numRating > 5) {
    throw new Error('Rating must be between 1 and 5.');
  }

  const { data, error } = await supabase
    .from('reviews')
    .insert({
      product_id: productId,
      order_id: orderId,
      user_id: user.id,
      rating: numRating,
      comment: String(comment || '').trim(),
      is_approved: true,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  revalidatePath('/menu');
  revalidatePath('/');
  return data;
}
