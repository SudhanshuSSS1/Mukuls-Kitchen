-- ============================================================================
-- 003_functions_triggers_realtime.sql
-- Triggers, atomic inventory functions, storage bucket, and Realtime setup
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Automatic updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'addresses', 'categories', 'products', 'product_images',
    'product_variants', 'product_customizations', 'wishlists', 'wishlist_items',
    'carts', 'cart_items', 'coupons', 'coupon_usages', 'delivery_partners',
    'orders', 'order_items', 'payments', 'refunds', 'deliveries', 'reviews',
    'ingredients', 'recipes', 'inventory_transactions', 'notifications',
    'business_settings', 'order_status_history'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_updated_at_%I ON public.%I;
       CREATE TRIGGER trg_updated_at_%I
       BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();',
      tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 2. New User Registration Trigger (always enforces role = 'customer')
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', NULL),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wishlists (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.carts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. Prevent self-promotion / privilege escalation on profiles
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service role (auth.uid() IS NULL in server/SQL console) or active admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified by non-admin users';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Unauthorized: account active status cannot be modified by non-admin users';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_privilege_escalation();

-- ----------------------------------------------------------------------------
-- 4. Atomic Inventory Deduction for an Order (idempotent via inventory_deducted)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.deduct_inventory_for_order(
  p_order_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_recipe RECORD;
  v_prev_qty NUMERIC(12,3);
  v_new_qty NUMERIC(12,3);
BEGIN
  SELECT id, order_number, inventory_deducted
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Prevent duplicate deduction
  IF v_order.inventory_deducted THEN
    RETURN false;
  END IF;

  FOR v_recipe IN
    SELECT
      r.ingredient_id,
      i.name AS ingredient_name,
      i.unit,
      i.min_stock_level,
      SUM(r.quantity_required * oi.quantity) AS total_needed
    FROM public.order_items oi
    JOIN public.recipes r ON r.product_id = oi.product_id
    JOIN public.ingredients i ON i.id = r.ingredient_id
    WHERE oi.order_id = p_order_id
    GROUP BY r.ingredient_id, i.name, i.unit, i.min_stock_level
  LOOP
    SELECT available_quantity INTO v_prev_qty
    FROM public.ingredients
    WHERE id = v_recipe.ingredient_id
    FOR UPDATE;

    v_new_qty := GREATEST(0, v_prev_qty - v_recipe.total_needed);

    UPDATE public.ingredients
    SET available_quantity = v_new_qty
    WHERE id = v_recipe.ingredient_id;

    INSERT INTO public.inventory_transactions (
      ingredient_id,
      order_id,
      transaction_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      notes,
      created_by
    ) VALUES (
      v_recipe.ingredient_id,
      p_order_id,
      'order_deduction',
      -v_recipe.total_needed,
      v_prev_qty,
      v_new_qty,
      'Auto-deducted for order ' || v_order.order_number,
      p_actor_id
    );

    -- Notify admin if ingredient crossed below min_stock_level
    IF v_new_qty <= v_recipe.min_stock_level THEN
      INSERT INTO public.notifications (
        role_target,
        title,
        message,
        type,
        reference_id
      ) VALUES (
        'admin',
        'Low Stock Alert: ' || v_recipe.ingredient_name,
        v_recipe.ingredient_name || ' is down to ' || v_new_qty || ' ' || v_recipe.unit || ' (min: ' || v_recipe.min_stock_level || ' ' || v_recipe.unit || ').',
        'low_inventory',
        v_recipe.ingredient_id
      );
    END IF;
  END LOOP;

  UPDATE public.orders
  SET inventory_deducted = true
  WHERE id = p_order_id;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Reverse Inventory Deduction on Order Cancel / Reject
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reverse_inventory_for_order(
  p_order_id UUID,
  p_actor_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_tx RECORD;
  v_prev_qty NUMERIC(12,3);
  v_new_qty NUMERIC(12,3);
BEGIN
  SELECT id, order_number, inventory_deducted
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR NOT v_order.inventory_deducted THEN
    RETURN false;
  END IF;

  FOR v_tx IN
    SELECT ingredient_id, ABS(quantity_change) AS restore_qty
    FROM public.inventory_transactions
    WHERE order_id = p_order_id AND transaction_type = 'order_deduction'
  LOOP
    SELECT available_quantity INTO v_prev_qty
    FROM public.ingredients
    WHERE id = v_tx.ingredient_id
    FOR UPDATE;

    v_new_qty := v_prev_qty + v_tx.restore_qty;

    UPDATE public.ingredients
    SET available_quantity = v_new_qty
    WHERE id = v_tx.ingredient_id;

    INSERT INTO public.inventory_transactions (
      ingredient_id,
      order_id,
      transaction_type,
      quantity_change,
      previous_quantity,
      new_quantity,
      notes,
      created_by
    ) VALUES (
      v_tx.ingredient_id,
      p_order_id,
      'order_reversal',
      v_tx.restore_qty,
      v_prev_qty,
      v_new_qty,
      'Restored on cancellation/rejection of order ' || v_order.order_number,
      p_actor_id
    );
  END LOOP;

  UPDATE public.orders
  SET inventory_deducted = false
  WHERE id = p_order_id;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Storage Bucket for Cloud Kitchen Media (Logos, Categories, Products)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('kitchen-media', 'kitchen-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read kitchen media" ON storage.objects;
CREATE POLICY "Public read kitchen media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'kitchen-media');

DROP POLICY IF EXISTS "Admins upload kitchen media" ON storage.objects;
CREATE POLICY "Admins upload kitchen media"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'kitchen-media' AND public.is_admin());

DROP POLICY IF EXISTS "Admins update kitchen media" ON storage.objects;
CREATE POLICY "Admins update kitchen media"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'kitchen-media' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete kitchen media" ON storage.objects;
CREATE POLICY "Admins delete kitchen media"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'kitchen-media' AND public.is_admin());

-- ----------------------------------------------------------------------------
-- 7. Supabase Realtime Publication
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'deliveries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
