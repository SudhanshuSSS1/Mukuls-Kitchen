-- ============================================================================
-- 002_rls_policies.sql
-- Security helper functions & Row Level Security (RLS) policies
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Security Helper Functions (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_delivery_partner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.delivery_partners dp ON dp.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.role = 'delivery_partner'
      AND p.is_active = true
      AND dp.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.current_delivery_partner_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dp.id
  FROM public.delivery_partners dp
  JOIN public.profiles p ON p.id = dp.user_id
  WHERE dp.user_id = auth.uid()
    AND p.role = 'delivery_partner'
    AND p.is_active = true
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- Enable RLS on all 26 tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_customizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_usages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- PROFILES
-- ----------------------------------------------------------------------------
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

CREATE POLICY "Admins can insert profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (public.is_admin() OR auth.uid() = id);

-- ----------------------------------------------------------------------------
-- ADDRESSES
-- ----------------------------------------------------------------------------
CREATE POLICY "Users manage own addresses"
  ON public.addresses FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- ----------------------------------------------------------------------------
-- CATALOG TABLES (Public Read, Admin Write)
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active categories"
  ON public.categories FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage categories"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Public read products"
  ON public.products FOR SELECT
  USING (true);

CREATE POLICY "Admins manage products"
  ON public.products FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Public read product images"
  ON public.product_images FOR SELECT
  USING (true);

CREATE POLICY "Admins manage product images"
  ON public.product_images FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Public read product variants"
  ON public.product_variants FOR SELECT
  USING (true);

CREATE POLICY "Admins manage product variants"
  ON public.product_variants FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Public read product customizations"
  ON public.product_customizations FOR SELECT
  USING (true);

CREATE POLICY "Admins manage product customizations"
  ON public.product_customizations FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- WISHLISTS & CARTS
-- ----------------------------------------------------------------------------
CREATE POLICY "Users manage own wishlist"
  ON public.wishlists FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own wishlist items"
  ON public.wishlist_items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.wishlists w
      WHERE w.id = wishlist_id AND w.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.wishlists w
      WHERE w.id = wishlist_id AND w.user_id = auth.uid()
    )
  );

CREATE POLICY "Users manage own cart"
  ON public.carts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own cart items"
  ON public.cart_items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_id AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.carts c
      WHERE c.id = cart_id AND c.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- COUPONS & COUPON USAGES
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active coupons"
  ON public.coupons FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins manage coupons"
  ON public.coupons FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Users view own coupon usages"
  ON public.coupon_usages FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Admins manage coupon usages"
  ON public.coupon_usages FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- DELIVERY PARTNERS
-- ----------------------------------------------------------------------------
CREATE POLICY "Partners view own record, admins manage all"
  ON public.delivery_partners FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin() OR EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.delivery_partner_id = delivery_partners.id
      AND o.customer_id = auth.uid()
  ));

CREATE POLICY "Admins manage delivery partners"
  ON public.delivery_partners FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Partners can update own availability"
  ON public.delivery_partners FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- ORDERS, ORDER ITEMS, ORDER STATUS HISTORY
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers view own orders, partners view assigned, admins view all"
  ON public.orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR delivery_partner_id = public.current_delivery_partner_id()
    OR public.is_admin()
  );

CREATE POLICY "Admins manage orders"
  ON public.orders FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Customers and partners view relevant order items"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR o.delivery_partner_id = public.current_delivery_partner_id()
          OR public.is_admin()
        )
    )
  );

CREATE POLICY "Admins manage order items"
  ON public.order_items FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "View order status history for accessible orders"
  ON public.order_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.customer_id = auth.uid()
          OR o.delivery_partner_id = public.current_delivery_partner_id()
          OR public.is_admin()
        )
    )
  );

CREATE POLICY "Admins manage order status history"
  ON public.order_status_history FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- DELIVERIES
-- ----------------------------------------------------------------------------
CREATE POLICY "View relevant deliveries"
  ON public.deliveries FOR SELECT
  USING (
    delivery_partner_id = public.current_delivery_partner_id()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

CREATE POLICY "Partners update assigned deliveries"
  ON public.deliveries FOR UPDATE
  USING (delivery_partner_id = public.current_delivery_partner_id() OR public.is_admin())
  WITH CHECK (delivery_partner_id = public.current_delivery_partner_id() OR public.is_admin());

CREATE POLICY "Admins insert or delete deliveries"
  ON public.deliveries FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- PAYMENTS & REFUNDS
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers view own payments, partners view assigned COD, admins all"
  ON public.payments FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND o.delivery_partner_id = public.current_delivery_partner_id()
    )
  );

CREATE POLICY "Admins manage payments"
  ON public.payments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Customers view own refunds, admins manage all"
  ON public.refunds FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

CREATE POLICY "Admins manage refunds"
  ON public.refunds FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- REVIEWS
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read approved reviews"
  ON public.reviews FOR SELECT
  USING (is_approved = true OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Authenticated users create own reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users edit own reviews or admins manage"
  ON public.reviews FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users delete own reviews or admins manage"
  ON public.reviews FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- ----------------------------------------------------------------------------
-- INVENTORY (Admin Only)
-- ----------------------------------------------------------------------------
CREATE POLICY "Admins manage ingredients"
  ON public.ingredients FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage recipes"
  ON public.recipes FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins manage inventory transactions"
  ON public.inventory_transactions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE POLICY "Users view relevant notifications"
  ON public.notifications FOR SELECT
  USING (
    user_id = auth.uid()
    OR (role_target = 'admin' AND public.is_admin())
    OR (role_target = 'delivery_partner' AND public.is_delivery_partner())
  );

CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (role_target = 'admin' AND public.is_admin())
  )
  WITH CHECK (
    user_id = auth.uid()
    OR (role_target = 'admin' AND public.is_admin())
  );

CREATE POLICY "Admins manage notifications"
  ON public.notifications FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- BUSINESS SETTINGS (Public Read, Admin Write)
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read business settings"
  ON public.business_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins update business settings"
  ON public.business_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
