-- ============================================================================
-- ALMERA STOREFRONT — MULTI-ADMIN & STAFF ROLE SUPPORT
-- ============================================================================
-- 1. Allow 'staff' alongside 'customer' and 'admin' in public.user_roles
-- 2. Remove the sole-email admin lock trigger so multiple admins and staff can
--    be managed cleanly via public.user_roles
-- 3. Add public.is_almera_console_user() for operational tables/RPCs, while
--    keeping Insights-only tables (finance_settings, operating_expenses)
--    restricted to public.is_almera_admin().
-- ============================================================================

-- 1. Update CHECK constraint on public.user_roles(role)
DO $$
DECLARE
  v_conname text;
BEGIN
  FOR v_conname IN
    SELECT con.conname
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
     WHERE nsp.nspname = 'public'
       AND rel.relname = 'user_roles'
       AND con.contype = 'c'
       AND pg_get_constraintdef(con.oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.user_roles DROP CONSTRAINT %I', v_conname);
  END LOOP;
END;
$$;

ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_role_check
  CHECK (role IN ('customer', 'staff', 'admin'));

-- 2. Drop sole-admin email lock trigger/function (roles are controlled by RLS + service_role)
DROP TRIGGER IF EXISTS trg_enforce_sole_almera_admin ON public.user_roles;
DROP FUNCTION IF EXISTS public.enforce_sole_almera_admin();

-- 3. Role helper functions
CREATE OR REPLACE FUNCTION public.is_almera_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles ur
     WHERE ur.user_id = auth.uid()
       AND ur.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_almera_console_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_roles ur
     WHERE ur.user_id = auth.uid()
       AND ur.role IN ('admin', 'staff')
  );
$$;

-- 4. Update operational RPC functions so Staff can manage orders & coupons
CREATE OR REPLACE FUNCTION public.restore_stock(p_table text, p_id uuid, p_quantity int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') <> 'service_role' AND NOT public.is_almera_console_user() THEN
    RAISE EXCEPTION 'Forbidden: Only service_role or Almera console users may restore stock.';
  END IF;
  IF p_table = 'products' THEN
    UPDATE public.products SET stock = stock + p_quantity, updated_at = now() WHERE id = p_id;
  ELSIF p_table = 'product_variants' THEN
    UPDATE public.product_variants SET stock = stock + p_quantity WHERE id = p_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.decrement_coupon_usage(p_code text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  rows_affected integer;
BEGIN
  IF COALESCE(current_setting('role', true), '') <> 'service_role' AND NOT public.is_almera_console_user() THEN
    RAISE EXCEPTION 'Forbidden: Only service_role or Almera console users may decrement coupon usage.';
  END IF;
  UPDATE public.coupons
     SET used_count = GREATEST(0, used_count - 1), updated_at = now()
   WHERE code = upper(trim(p_code)) AND used_count > 0;
  GET DIAGNOSTICS rows_affected = ROW_COUNT;
  RETURN rows_affected > 0;
END;
$$;

-- 5. Update operational RLS policies to allow Admin & Staff (Insights tables stay Admin-only)
DROP POLICY IF EXISTS "Public read active categories" ON public.categories;
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = true OR public.is_almera_console_user());
DROP POLICY IF EXISTS "Admin full categories" ON public.categories;
CREATE POLICY "Admin full categories" ON public.categories
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Public read active products" ON public.products;
CREATE POLICY "Public read active products" ON public.products
  FOR SELECT USING (is_active = true OR public.is_almera_console_user());
DROP POLICY IF EXISTS "Admin full products" ON public.products;
CREATE POLICY "Admin full products" ON public.products
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Public read active variants" ON public.product_variants;
CREATE POLICY "Public read active variants" ON public.product_variants
  FOR SELECT USING (is_active = true OR public.is_almera_console_user());
DROP POLICY IF EXISTS "Admin full variants" ON public.product_variants;
CREATE POLICY "Admin full variants" ON public.product_variants
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full coupons" ON public.coupons;
CREATE POLICY "Admin full coupons" ON public.coupons
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full orders" ON public.orders;
CREATE POLICY "Admin full orders" ON public.orders
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());
DROP POLICY IF EXISTS "Customers read own orders" ON public.orders;
CREATE POLICY "Customers read own orders" ON public.orders
  FOR SELECT USING (user_id = auth.uid() OR public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full order_items" ON public.order_items;
CREATE POLICY "Admin full order_items" ON public.order_items
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());
DROP POLICY IF EXISTS "Customers read own order_items" ON public.order_items;
CREATE POLICY "Customers read own order_items" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
       WHERE o.id = order_items.order_id
         AND (o.user_id = auth.uid() OR public.is_almera_console_user())
    )
  );

DROP POLICY IF EXISTS "Read own user_roles" ON public.user_roles;
CREATE POLICY "Read own user_roles" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_almera_admin());

DROP POLICY IF EXISTS "Admin full audit_log" ON public.audit_log;
CREATE POLICY "Admin full audit_log" ON public.audit_log
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Users can read own addresses" ON public.customer_addresses;
CREATE POLICY "Users can read own addresses" ON public.customer_addresses
  FOR SELECT USING (user_id = auth.uid() OR public.is_almera_console_user());
DROP POLICY IF EXISTS "Admin full access customer_addresses" ON public.customer_addresses;
CREATE POLICY "Admin full access customer_addresses" ON public.customer_addresses
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_almera_console_user());
DROP POLICY IF EXISTS "Admin full access profiles" ON public.profiles;
CREATE POLICY "Admin full access profiles" ON public.profiles
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full site settings" ON public.site_settings;
CREATE POLICY "Admin full site settings" ON public.site_settings
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full product_costs" ON public.product_costs;
CREATE POLICY "Admin full product_costs" ON public.product_costs
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full product_variant_costs" ON public.product_variant_costs;
CREATE POLICY "Admin full product_variant_costs" ON public.product_variant_costs
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full order_item_costs" ON public.order_item_costs;
CREATE POLICY "Admin full order_item_costs" ON public.order_item_costs
  FOR ALL USING (public.is_almera_console_user()) WITH CHECK (public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin upload product-images" ON storage.objects;
CREATE POLICY "Admin upload product-images" ON storage.objects
  FOR ALL
  USING (bucket_id = 'product-images' AND public.is_almera_console_user())
  WITH CHECK (bucket_id = 'product-images' AND public.is_almera_console_user());

DROP POLICY IF EXISTS "Admin full payment-proofs" ON storage.objects;
CREATE POLICY "Admin full payment-proofs" ON storage.objects
  FOR ALL
  USING (bucket_id = 'payment-proofs' AND public.is_almera_console_user())
  WITH CHECK (bucket_id = 'payment-proofs' AND public.is_almera_console_user());

-- Note: public.finance_settings and public.operating_expenses intentionally keep
-- public.is_almera_admin() so Staff accounts cannot read/modify Insights finance config or opex.
