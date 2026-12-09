'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/services/auth';
import { transitionOrderStatus } from '@/lib/services/orders';
import { createNotification } from '@/lib/services/notifications';
import { slugify } from '@/lib/utils';
import {
  productSchema,
  categorySchema,
  couponSchema,
  ingredientSchema,
  businessSettingsSchema,
} from '@/lib/validations/schemas';

export async function upsertCategoryAction(payload) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const parsed = categorySchema.parse(payload);
  const slug = parsed.slug ? slugify(parsed.slug) : slugify(parsed.name);

  if (payload.id) {
    const { data, error } = await db
      .from('categories')
      .update({ ...parsed, slug, image_url: parsed.image_url || null })
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/categories');
    revalidatePath('/menu');
    revalidatePath('/');
    return data;
  } else {
    const { data, error } = await db
      .from('categories')
      .insert({ ...parsed, slug, image_url: parsed.image_url || null })
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/categories');
    revalidatePath('/menu');
    revalidatePath('/');
    return data;
  }
}

export async function deleteCategoryAction(id) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const { error } = await db.from('categories').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/categories');
  revalidatePath('/menu');
  revalidatePath('/');
  return { success: true };
}

export async function upsertProductAction(payload) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;

  const parsed = productSchema.parse(payload);
  const slug = parsed.slug ? slugify(parsed.slug) : slugify(parsed.name);
  const discountPrice =
    parsed.discount_price === '' || parsed.discount_price === undefined || parsed.discount_price === null
      ? null
      : Number(parsed.discount_price);

  if (discountPrice !== null && discountPrice > parsed.price) {
    throw new Error('Discount price cannot exceed regular price.');
  }

  const productData = {
    ...parsed,
    slug,
    discount_price: discountPrice,
  };

  let product;
  if (payload.id) {
    const { data, error } = await db
      .from('products')
      .update(productData)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    product = data;
  } else {
    const { data, error } = await db
      .from('products')
      .insert(productData)
      .select()
      .single();
    if (error) throw new Error(error.message);
    product = data;
  }

  // Sync product images if provided
  if (Array.isArray(payload.imageUrls)) {
    await db.from('product_images').delete().eq('product_id', product.id);
    const validUrls = payload.imageUrls.map((u) => String(u).trim()).filter(Boolean);
    if (validUrls.length > 0) {
      await db.from('product_images').insert(
        validUrls.map((url, idx) => ({
          product_id: product.id,
          image_url: url,
          alt_text: product.name,
          display_order: idx,
          is_primary: idx === 0,
        }))
      );
    }
  }

  // Sync variants if provided
  if (Array.isArray(payload.variants)) {
    await db.from('product_variants').delete().eq('product_id', product.id);
    const validVariants = payload.variants.filter((v) => v.name && v.name.trim());
    if (validVariants.length > 0) {
      await db.from('product_variants').insert(
        validVariants.map((v, idx) => ({
          product_id: product.id,
          name: v.name.trim(),
          price_delta: Number(v.price_delta || 0),
          is_available: v.is_available !== false,
          display_order: idx,
        }))
      );
    }
  }

  // Sync customizations if provided
  if (Array.isArray(payload.customizations)) {
    await db.from('product_customizations').delete().eq('product_id', product.id);
    const validCustom = payload.customizations.filter(
      (c) => c.group_name?.trim() && c.option_name?.trim()
    );
    if (validCustom.length > 0) {
      await db.from('product_customizations').insert(
        validCustom.map((c) => ({
          product_id: product.id,
          group_name: c.group_name.trim(),
          option_name: c.option_name.trim(),
          price_delta: Math.max(0, Number(c.price_delta || 0)),
          is_required: Boolean(c.is_required),
          max_select: Number(c.max_select || 1),
          is_available: c.is_available !== false,
        }))
      );
    }
  }

  // Sync recipe ingredients if provided
  if (Array.isArray(payload.recipes)) {
    await db.from('recipes').delete().eq('product_id', product.id);
    const validRecipes = payload.recipes.filter(
      (r) => r.ingredient_id && Number(r.quantity_required) > 0
    );
    if (validRecipes.length > 0) {
      await db.from('recipes').insert(
        validRecipes.map((r) => ({
          product_id: product.id,
          ingredient_id: r.ingredient_id,
          quantity_required: Number(r.quantity_required),
        }))
      );
    }
  }

  revalidatePath('/admin/products');
  revalidatePath('/menu');
  revalidatePath('/');
  return product;
}

export async function toggleProductAvailabilityAction(id, isAvailable) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const { error } = await db
    .from('products')
    .update({ is_available: isAvailable })
    .eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/products');
  revalidatePath('/menu');
  revalidatePath('/');
  return { success: true };
}

export async function deleteProductAction(id) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const { error } = await db.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/products');
  revalidatePath('/menu');
  revalidatePath('/');
  return { success: true };
}

export async function updateOrderStatusAction({ orderId, newStatus, notes, rejectionReason }) {
  const { user, adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const updated = await transitionOrderStatus({
    db,
    orderId,
    newStatus,
    actorId: user.id,
    notes,
    rejectionReason,
  });
  revalidatePath('/admin/orders');
  revalidatePath(`/orders/${orderId}`);
  return updated;
}

export async function assignDeliveryPartnerAction({ orderId, partnerId }) {
  const { user, adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;

  const { data: order, error: orderErr } = await db
    .from('orders')
    .select('id, order_number, order_type, status')
    .eq('id', orderId)
    .single();

  if (orderErr || !order) throw new Error('Order not found.');
  if (order.order_type !== 'delivery') {
    throw new Error('Delivery partner cannot be assigned to pickup orders.');
  }

  const { data: partner, error: partnerErr } = await db
    .from('delivery_partners')
    .select('id, user_id, is_active')
    .eq('id', partnerId)
    .single();

  if (partnerErr || !partner || !partner.is_active) {
    throw new Error('Selected delivery partner is unavailable.');
  }

  await db
    .from('orders')
    .update({ delivery_partner_id: partner.id })
    .eq('id', orderId);

  const { data: existingDelivery } = await db
    .from('deliveries')
    .select('id')
    .eq('order_id', orderId)
    .single();

  if (existingDelivery) {
    await db
      .from('deliveries')
      .update({
        delivery_partner_id: partner.id,
        status: 'assigned',
        assigned_at: new Date().toISOString(),
      })
      .eq('id', existingDelivery.id);
  } else {
    await db.from('deliveries').insert({
      order_id: orderId,
      delivery_partner_id: partner.id,
      status: 'assigned',
    });
  }

  await createNotification({
    userId: partner.user_id,
    roleTarget: 'delivery_partner',
    title: `New Delivery Assigned: ${order.order_number}`,
    message: 'You have been assigned a new delivery order. Tap to view details.',
    type: 'delivery_assigned',
    referenceId: order.id,
  });

  await createNotification({
    roleTarget: 'admin',
    title: `Delivery Partner Assigned (${order.order_number})`,
    message: 'Order has been assigned to a delivery partner.',
    type: 'delivery_update',
    referenceId: order.id,
  });

  revalidatePath('/admin/orders');
  revalidatePath('/delivery/dashboard');
  return { success: true, actorId: user.id };
}

export async function markCodPaymentPaidAction({ orderId }) {
  const { user, adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;

  const { data: order } = await db
    .from('orders')
    .select('id, payment_method, payment_status')
    .eq('id', orderId)
    .single();

  if (!order) throw new Error('Order not found.');
  if (order.payment_method !== 'cod') {
    throw new Error('Only COD payments can be manually marked as collected.');
  }

  await db
    .from('orders')
    .update({ payment_status: 'paid' })
    .eq('id', orderId);

  await db
    .from('payments')
    .update({
      status: 'captured',
      collected_by: user.id,
      collected_at: new Date().toISOString(),
    })
    .eq('order_id', orderId);

  revalidatePath('/admin/orders');
  revalidatePath('/admin/payments');
  return { success: true };
}

export async function recordRefundAction({ paymentId, orderId, amount, reason }) {
  const { user, adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;

  const refundAmount = Number(amount);
  if (!refundAmount || refundAmount <= 0) {
    throw new Error('Refund amount must be greater than zero.');
  }

  const { data: payment } = await db
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .single();

  if (!payment) throw new Error('Payment record not found.');
  if (refundAmount > Number(payment.amount)) {
    throw new Error('Refund amount cannot exceed captured payment amount.');
  }

  const { data: refund, error } = await db
    .from('refunds')
    .insert({
      payment_id: paymentId,
      order_id: orderId,
      amount: refundAmount,
      reason: reason || 'Admin initiated refund',
      status: 'processed',
      processed_by: user.id,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const isFull = refundAmount >= Number(payment.amount);
  await db
    .from('orders')
    .update({ payment_status: isFull ? 'refunded' : 'partially_refunded' })
    .eq('id', orderId);

  if (isFull) {
    await db
      .from('payments')
      .update({ status: 'refunded' })
      .eq('id', paymentId);
  }

  revalidatePath('/admin/payments');
  revalidatePath('/admin/orders');
  return refund;
}

export async function createDeliveryPartnerAction(payload) {
  const { adminClient } = await requireAdmin();
  if (!adminClient) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required to create delivery partner accounts.');
  }

  const { full_name, email, phone, password, vehicle_type, vehicle_number, license_number, current_zone } = payload;
  if (!email || !password || password.length < 6) {
    throw new Error('Valid email and password (min 6 chars) are required.');
  }

  const { data: createdUser, error: authErr } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name, phone },
  });

  if (authErr) throw new Error(authErr.message);

  const userId = createdUser.user.id;
  await adminClient
    .from('profiles')
    .update({ full_name, phone, role: 'delivery_partner', is_active: true })
    .eq('id', userId);

  const { data: partner, error: dpErr } = await adminClient
    .from('delivery_partners')
    .insert({
      user_id: userId,
      vehicle_type: vehicle_type || 'Bike',
      vehicle_number: vehicle_number || null,
      license_number: license_number || null,
      current_zone: current_zone || null,
      is_available: true,
      is_active: true,
    })
    .select()
    .single();

  if (dpErr) throw new Error(dpErr.message);

  revalidatePath('/admin/delivery');
  return partner;
}

export async function updateDeliveryPartnerAction(id, updates) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const { error } = await db
    .from('delivery_partners')
    .update({
      vehicle_type: updates.vehicle_type,
      vehicle_number: updates.vehicle_number,
      license_number: updates.license_number,
      current_zone: updates.current_zone,
      is_active: updates.is_active,
      is_available: updates.is_available,
    })
    .eq('id', id);

  if (error) throw new Error(error.message);
  revalidatePath('/admin/delivery');
  return { success: true };
}

export async function toggleCustomerActiveAction(userId, isActive) {
  const { user, adminClient, supabase } = await requireAdmin();
  if (user.id === userId) {
    throw new Error('You cannot deactivate your own admin account.');
  }
  const db = adminClient || supabase;
  const { error } = await db
    .from('profiles')
    .update({ is_active: isActive })
    .eq('id', userId);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/customers');
  return { success: true };
}

export async function upsertCouponAction(payload) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const parsed = couponSchema.parse(payload);

  const dataToSave = {
    ...parsed,
    max_discount: parsed.max_discount ? Number(parsed.max_discount) : null,
    usage_limit: parsed.usage_limit ? Number(parsed.usage_limit) : null,
    starts_at: parsed.starts_at || null,
    expires_at: parsed.expires_at || null,
  };

  if (payload.id) {
    const { data, error } = await db
      .from('coupons')
      .update(dataToSave)
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/coupons');
    return data;
  } else {
    const { data, error } = await db
      .from('coupons')
      .insert(dataToSave)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/coupons');
    return data;
  }
}

export async function deleteCouponAction(id) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const { error } = await db.from('coupons').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/coupons');
  return { success: true };
}

export async function upsertIngredientAction(payload) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const parsed = ingredientSchema.parse(payload);

  if (payload.id) {
    const { data, error } = await db
      .from('ingredients')
      .update({
        name: parsed.name,
        unit: parsed.unit,
        min_stock_level: parsed.min_stock_level,
        cost_per_unit: parsed.cost_per_unit,
      })
      .eq('id', payload.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/inventory');
    return data;
  } else {
    const { data, error } = await db
      .from('ingredients')
      .insert(parsed)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/admin/inventory');
    return data;
  }
}

export async function adjustInventoryAction({ ingredientId, transactionType, quantityChange, notes }) {
  const { user, adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;

  const delta = Number(quantityChange);
  if (!delta) throw new Error('Quantity change must be non-zero.');

  const { data: ing, error: ingErr } = await db
    .from('ingredients')
    .select('*')
    .eq('id', ingredientId)
    .single();
  if (ingErr || !ing) throw new Error('Ingredient not found.');

  const prevQty = Number(ing.available_quantity);
  const signedDelta =
    transactionType === 'wastage' ? -Math.abs(delta) : transactionType === 'restock' ? Math.abs(delta) : delta;
  const newQty = Math.max(0, +(prevQty + signedDelta).toFixed(3));

  await db
    .from('ingredients')
    .update({ available_quantity: newQty })
    .eq('id', ingredientId);

  await db.from('inventory_transactions').insert({
    ingredient_id: ingredientId,
    transaction_type: transactionType,
    quantity_change: signedDelta,
    previous_quantity: prevQty,
    new_quantity: newQty,
    notes: notes || null,
    created_by: user.id,
  });

  if (newQty <= Number(ing.min_stock_level)) {
    await createNotification({
      roleTarget: 'admin',
      title: `Low Stock Alert: ${ing.name}`,
      message: `${ing.name} stock is ${newQty} ${ing.unit} (minimum: ${ing.min_stock_level} ${ing.unit}).`,
      type: 'low_inventory',
      referenceId: ing.id,
    });
  }

  revalidatePath('/admin/inventory');
  return { success: true, newQty };
}

export async function updateBusinessSettingsAction(payload) {
  const { adminClient, supabase } = await requireAdmin();
  const db = adminClient || supabase;
  const parsed = businessSettingsSchema.parse(payload);

  const { data: existing } = await db
    .from('business_settings')
    .select('id')
    .limit(1)
    .single();

  if (existing) {
    const { data, error } = await db
      .from('business_settings')
      .update(parsed)
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/settings');
    return data;
  } else {
    const { data, error } = await db
      .from('business_settings')
      .insert(parsed)
      .select()
      .single();
    if (error) throw new Error(error.message);
    revalidatePath('/', 'layout');
    revalidatePath('/admin/settings');
    return data;
  }
}
