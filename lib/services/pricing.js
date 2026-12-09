/**
 * Server-side pricing, availability, serviceable pincode, and coupon validation.
 * Never trusts client-computed prices, discounts, taxes, or totals.
 */
export async function calculateOrderPricing({
  db,
  items,
  orderType,
  couponCode,
  userId,
  deliveryPincode,
}) {
  // 1. Fetch business settings
  const { data: settings, error: settingsError } = await db
    .from('business_settings')
    .select('*')
    .limit(1)
    .single();

  if (settingsError || !settings) {
    throw new Error('Business settings not configured.');
  }

  if (!settings.is_open) {
    throw new Error('The kitchen is currently closed for new orders.');
  }

  if (orderType === 'pickup' && !settings.pickup_enabled) {
    throw new Error('Customer pickup is currently disabled.');
  }

  if (orderType === 'delivery') {
    const allowedPincodes = settings.serviceable_pincodes || [];
    if (
      allowedPincodes.length > 0 &&
      deliveryPincode &&
      !allowedPincodes.includes(String(deliveryPincode).trim())
    ) {
      throw new Error(
        `Sorry, we do not deliver to pincode ${deliveryPincode} yet. Serviceable pincodes: ${allowedPincodes.join(', ')}`
      );
    }
  }

  // 2. Fetch referenced products, variants, and customizations from database
  const productIds = [...new Set(items.map((i) => i.product_id))];
  const variantIds = [...new Set(items.map((i) => i.variant_id).filter(Boolean))];
  const customizationIds = [
    ...new Set(items.flatMap((i) => i.customization_ids || [])),
  ];

  const { data: products, error: prodError } = await db
    .from('products')
    .select('*')
    .in('id', productIds);

  if (prodError || !products) {
    throw new Error('Failed to verify menu items.');
  }

  const productMap = new Map(products.map((p) => [p.id, p]));

  let variantMap = new Map();
  if (variantIds.length > 0) {
    const { data: variants } = await db
      .from('product_variants')
      .select('*')
      .in('id', variantIds);
    variantMap = new Map((variants || []).map((v) => [v.id, v]));
  }

  let customizationMap = new Map();
  if (customizationIds.length > 0) {
    const { data: customizations } = await db
      .from('product_customizations')
      .select('*')
      .in('id', customizationIds);
    customizationMap = new Map((customizations || []).map((c) => [c.id, c]));
  }

  // 3. Validate each item and compute server-authoritative line items
  let subtotal = 0;
  const resolvedItems = [];

  for (const item of items) {
    const product = productMap.get(item.product_id);
    if (!product) {
      throw new Error('One or more items in your cart no longer exist.');
    }
    if (!product.is_available) {
      throw new Error(`"${product.name}" is currently unavailable.`);
    }

    const basePrice =
      product.discount_price !== null && product.discount_price !== undefined
        ? Number(product.discount_price)
        : Number(product.price);

    let variantName = null;
    let variantDelta = 0;
    if (item.variant_id) {
      const variant = variantMap.get(item.variant_id);
      if (!variant || variant.product_id !== product.id || !variant.is_available) {
        throw new Error(`Selected variant for "${product.name}" is unavailable.`);
      }
      variantName = variant.name;
      variantDelta = Number(variant.price_delta || 0);
    }

    const selectedCustomizations = [];
    let customizationDelta = 0;
    for (const cid of item.customization_ids || []) {
      const custom = customizationMap.get(cid);
      if (custom && custom.product_id === product.id && custom.is_available) {
        customizationDelta += Number(custom.price_delta || 0);
        selectedCustomizations.push({
          id: custom.id,
          group_name: custom.group_name,
          option_name: custom.option_name,
          price_delta: Number(custom.price_delta || 0),
        });
      }
    }

    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error('Invalid item quantity.');
    }

    const unitPrice = Math.max(0, +(basePrice + variantDelta + customizationDelta).toFixed(2));
    const totalPrice = +(unitPrice * quantity).toFixed(2);
    subtotal += totalPrice;

    resolvedItems.push({
      product_id: product.id,
      product_name: product.name,
      variant_name: variantName,
      customizations: selectedCustomizations,
      unit_price: unitPrice,
      quantity,
      total_price: totalPrice,
    });
  }

  subtotal = +subtotal.toFixed(2);

  // Check minimum order value
  if (subtotal < Number(settings.min_order_value || 0)) {
    throw new Error(
      `Minimum order value is ₹${Number(settings.min_order_value).toFixed(0)}. Please add items worth ₹${(
        Number(settings.min_order_value) - subtotal
      ).toFixed(0)} more.`
    );
  }

  // 4. Validate Coupon (if supplied)
  let discountAmount = 0;
  let validatedCoupon = null;

  if (couponCode && String(couponCode).trim() !== '') {
    const normalizedCode = String(couponCode).trim().toUpperCase();
    const { data: coupon } = await db
      .from('coupons')
      .select('*')
      .eq('code', normalizedCode)
      .single();

    if (!coupon || !coupon.is_active) {
      throw new Error(`Coupon "${normalizedCode}" is invalid or inactive.`);
    }

    const now = new Date();
    if (coupon.starts_at && new Date(coupon.starts_at) > now) {
      throw new Error(`Coupon "${normalizedCode}" is not active yet.`);
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < now) {
      throw new Error(`Coupon "${normalizedCode}" has expired.`);
    }
    if (coupon.usage_limit && coupon.times_used >= coupon.usage_limit) {
      throw new Error(`Coupon "${normalizedCode}" has reached its usage limit.`);
    }
    if (subtotal < Number(coupon.min_order_value || 0)) {
      throw new Error(
        `Coupon "${normalizedCode}" requires a minimum order of ₹${Number(
          coupon.min_order_value
        ).toFixed(0)}.`
      );
    }

    if (userId && coupon.per_customer_limit) {
      const { count } = await db
        .from('coupon_usages')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_id', coupon.id)
        .eq('user_id', userId);

      if ((count || 0) >= coupon.per_customer_limit) {
        throw new Error(
          `You have already used coupon "${normalizedCode}" the maximum allowed times.`
        );
      }
    }

    if (coupon.discount_type === 'percentage') {
      discountAmount = (subtotal * Number(coupon.discount_value)) / 100;
      if (coupon.max_discount !== null && coupon.max_discount !== undefined) {
        discountAmount = Math.min(discountAmount, Number(coupon.max_discount));
      }
    } else {
      discountAmount = Number(coupon.discount_value);
    }

    discountAmount = +Math.min(subtotal, Math.max(0, discountAmount)).toFixed(2);
    validatedCoupon = coupon;
  }

  // 5. Delivery charge & taxes
  let deliveryCharge = 0;
  if (orderType === 'delivery') {
    const freeAbove = Number(settings.free_delivery_above || 0);
    if (freeAbove > 0 && subtotal >= freeAbove) {
      deliveryCharge = 0;
    } else {
      deliveryCharge = +Number(settings.delivery_charge || 0).toFixed(2);
    }
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxPercentage = Number(settings.tax_percentage || 0);
  const taxAmount = +((taxableAmount * taxPercentage) / 100).toFixed(2);
  const totalAmount = +(taxableAmount + deliveryCharge + taxAmount).toFixed(2);

  return {
    settings,
    resolvedItems,
    validatedCoupon,
    pricing: {
      subtotal,
      discount_amount: discountAmount,
      delivery_charge: deliveryCharge,
      tax_amount: taxAmount,
      tax_percentage: taxPercentage,
      total_amount: totalAmount,
    },
  };
}
