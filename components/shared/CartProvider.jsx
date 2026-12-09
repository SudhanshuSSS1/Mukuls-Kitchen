'use client';

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/components/shared/AuthProvider';
import { toast } from 'sonner';

const CartContext = createContext({
  items: [],
  couponCode: '',
  loading: false,
  itemCount: 0,
  subtotal: 0,
  addItem: async () => {},
  updateQuantity: async () => {},
  removeItem: async () => {},
  clearCart: async () => {},
  setCouponCode: () => {},
});

const GUEST_CART_KEY = 'mck_guest_cart_v1';

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [couponCode, setCouponCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [cartId, setCartId] = useState(null);
  const supabase = createClient();

  const buildItemKey = (item) => {
    const custIds = (item.selected_customizations || [])
      .map((c) => c.id)
      .sort()
      .join(',');
    return `${item.product_id}:${item.variant_id || 'base'}:${custIds}`;
  };

  const loadSupabaseCart = useCallback(
    async (uid) => {
      if (!supabase || !uid) return;
      setLoading(true);
      try {
        let { data: cart } = await supabase
          .from('carts')
          .select('id, coupon_code')
          .eq('user_id', uid)
          .single();

        if (!cart) {
          const { data: created } = await supabase
            .from('carts')
            .insert({ user_id: uid })
            .select('id, coupon_code')
            .single();
          cart = created;
        }

        if (!cart) return;
        setCartId(cart.id);
        setCouponCode(cart.coupon_code || '');

        // Merge guest cart items on login if any exist in sessionStorage
        const guestRaw =
          typeof window !== 'undefined' ? window.sessionStorage.getItem(GUEST_CART_KEY) : null;
        if (guestRaw) {
          try {
            const guestItems = JSON.parse(guestRaw);
            if (Array.isArray(guestItems) && guestItems.length > 0) {
              for (const gItem of guestItems) {
                await supabase.from('cart_items').insert({
                  cart_id: cart.id,
                  product_id: gItem.product_id,
                  variant_id: gItem.variant_id || null,
                  selected_customizations: gItem.selected_customizations || [],
                  quantity: gItem.quantity || 1,
                });
              }
            }
          } catch {
            // ignore parse errors
          }
          window.sessionStorage.removeItem(GUEST_CART_KEY);
        }

        const { data: dbItems } = await supabase
          .from('cart_items')
          .select(
            `
            id, product_id, variant_id, selected_customizations, quantity,
            product:products(id, name, slug, price, discount_price, is_veg, is_available, images:product_images(image_url, is_primary)),
            variant:product_variants(id, name, price_delta)
          `
          )
          .eq('cart_id', cart.id)
          .order('created_at', { ascending: true });

        const mapped = (dbItems || [])
          .filter((row) => row.product)
          .map((row) => {
            const base =
              row.product.discount_price !== null && row.product.discount_price !== undefined
                ? Number(row.product.discount_price)
                : Number(row.product.price);
            const vDelta = Number(row.variant?.price_delta || 0);
            const cDelta = (row.selected_customizations || []).reduce(
              (acc, c) => acc + Number(c.price_delta || 0),
              0
            );
            const primaryImg =
              row.product.images?.find((i) => i.is_primary)?.image_url ||
              row.product.images?.[0]?.image_url ||
              null;

            return {
              id: row.id,
              product_id: row.product_id,
              product_name: row.product.name,
              slug: row.product.slug,
              is_veg: row.product.is_veg,
              is_available: row.product.is_available,
              image_url: primaryImg,
              variant_id: row.variant_id,
              variant_name: row.variant?.name || null,
              selected_customizations: row.selected_customizations || [],
              unit_price: +(base + vDelta + cDelta).toFixed(2),
              quantity: row.quantity,
            };
          });

        setItems(mapped);
      } finally {
        setLoading(false);
      }
    },
    [supabase]
  );

  useEffect(() => {
    if (user?.id) {
      loadSupabaseCart(user.id);
    } else {
      setCartId(null);
      if (typeof window !== 'undefined') {
        try {
          const saved = window.sessionStorage.getItem(GUEST_CART_KEY);
          setItems(saved ? JSON.parse(saved) : []);
        } catch {
          setItems([]);
        }
      }
    }
  }, [user?.id, loadSupabaseCart]);

  const persistGuest = (nextItems) => {
    if (typeof window !== 'undefined' && !user?.id) {
      window.sessionStorage.setItem(GUEST_CART_KEY, JSON.stringify(nextItems));
    }
  };

  const addItem = async ({
    product,
    variant = null,
    customizations = [],
    quantity = 1,
  }) => {
    if (!product?.is_available) {
      toast.error('This item is currently unavailable.');
      return;
    }

    const base =
      product.discount_price !== null && product.discount_price !== undefined
        ? Number(product.discount_price)
        : Number(product.price);
    const vDelta = Number(variant?.price_delta || 0);
    const cDelta = customizations.reduce((acc, c) => acc + Number(c.price_delta || 0), 0);
    const unitPrice = +(base + vDelta + cDelta).toFixed(2);
    const primaryImg =
      product.images?.find((i) => i.is_primary)?.image_url ||
      product.images?.[0]?.image_url ||
      product.image_url ||
      null;

    const newItem = {
      id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      product_id: product.id,
      product_name: product.name,
      slug: product.slug,
      is_veg: product.is_veg,
      is_available: product.is_available,
      image_url: primaryImg,
      variant_id: variant?.id || null,
      variant_name: variant?.name || null,
      selected_customizations: customizations,
      unit_price: unitPrice,
      quantity: Math.max(1, Number(quantity || 1)),
    };

    const key = buildItemKey(newItem);
    const existing = items.find((i) => buildItemKey(i) === key);

    if (user?.id && supabase && cartId) {
      if (existing) {
        const nextQty = existing.quantity + newItem.quantity;
        await supabase
          .from('cart_items')
          .update({ quantity: nextQty })
          .eq('id', existing.id);
        await loadSupabaseCart(user.id);
      } else {
        await supabase.from('cart_items').insert({
          cart_id: cartId,
          product_id: newItem.product_id,
          variant_id: newItem.variant_id,
          selected_customizations: newItem.selected_customizations,
          quantity: newItem.quantity,
        });
        await loadSupabaseCart(user.id);
      }
    } else {
      let nextItems;
      if (existing) {
        nextItems = items.map((i) =>
          buildItemKey(i) === key ? { ...i, quantity: i.quantity + newItem.quantity } : i
        );
      } else {
        nextItems = [...items, newItem];
      }
      setItems(nextItems);
      persistGuest(nextItems);
    }

    toast.success(`Added ${product.name} to cart`);
  };

  const updateQuantity = async (itemId, nextQty) => {
    if (nextQty <= 0) {
      return removeItem(itemId);
    }
    if (user?.id && supabase) {
      await supabase.from('cart_items').update({ quantity: nextQty }).eq('id', itemId);
      setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, quantity: nextQty } : i)));
    } else {
      const next = items.map((i) => (i.id === itemId ? { ...i, quantity: nextQty } : i));
      setItems(next);
      persistGuest(next);
    }
  };

  const removeItem = async (itemId) => {
    if (user?.id && supabase) {
      await supabase.from('cart_items').delete().eq('id', itemId);
    }
    const next = items.filter((i) => i.id !== itemId);
    setItems(next);
    persistGuest(next);
  };

  const clearCart = async () => {
    if (user?.id && supabase && cartId) {
      await supabase.from('cart_items').delete().eq('cart_id', cartId);
      await supabase.from('carts').update({ coupon_code: null }).eq('id', cartId);
    }
    setItems([]);
    setCouponCode('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(GUEST_CART_KEY);
    }
  };

  const itemCount = items.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
  const subtotal = +items
    .reduce((acc, i) => acc + Number(i.unit_price || 0) * Number(i.quantity || 0), 0)
    .toFixed(2);

  return (
    <CartContext.Provider
      value={{
        items,
        couponCode,
        loading,
        itemCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        setCouponCode,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
