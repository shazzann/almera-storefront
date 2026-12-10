-- ============================================================================
-- ALMERA STOREFRONT — ADMIN-ONLY COST TRACKING, FINANCE SETTINGS & OPEX
-- ============================================================================
-- Security note: public.products and public.site_settings have USING (true)
-- public SELECT RLS policies. All cost prices, variant cost overrides,
-- order item cost snapshots, gateway/courier fee settings, and operating
-- expenses live in dedicated admin-only tables below.

-- 1. PRODUCT COSTS (UNSTITCHED & STITCHED)
CREATE TABLE IF NOT EXISTS public.product_costs (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  cost_unstitched numeric(10,2) CHECK (cost_unstitched IS NULL OR cost_unstitched >= 0),
  cost_stitched numeric(10,2) CHECK (cost_stitched IS NULL OR cost_stitched >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. PER-VARIANT COST OVERRIDES (E.G. SIZE XXL TAILORING OR FABRIC DIFFERENCES)
CREATE TABLE IF NOT EXISTS public.product_variant_costs (
  variant_id uuid PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  cost_override numeric(10,2) CHECK (cost_override IS NULL OR cost_override >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_variant_costs_product_idx
  ON public.product_variant_costs (product_id);

-- 3. ORDER ITEM COST SNAPSHOTS (IMMUTABLE POINT-IN-TIME COGS)
CREATE TABLE IF NOT EXISTS public.order_item_costs (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  unit_cost numeric(10,2) CHECK (unit_cost IS NULL OR unit_cost >= 0),
  cost_source text NOT NULL DEFAULT 'missing' CHECK (
    cost_source IN ('variant_override', 'product_stitched', 'product_unstitched', 'backfill', 'manual', 'missing')
  ),
  snapshotted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_item_costs_order_idx
  ON public.order_item_costs (order_id);

-- 4. FINANCE SETTINGS (SINGLETON ROW ID = 1)
CREATE TABLE IF NOT EXISTS public.finance_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  card_fee_pct numeric(5,2) NOT NULL DEFAULT 3.50 CHECK (card_fee_pct >= 0 AND card_fee_pct <= 100),
  courier_first_piece numeric(10,2) NOT NULL DEFAULT 450 CHECK (courier_first_piece >= 0),
  courier_extra_piece numeric(10,2) NOT NULL DEFAULT 100 CHECK (courier_extra_piece >= 0),
  cod_extra_fee numeric(10,2) NOT NULL DEFAULT 50 CHECK (cod_extra_fee >= 0),
  packaging_cost_per_order numeric(10,2) NOT NULL DEFAULT 75 CHECK (packaging_cost_per_order >= 0),
  default_tailoring_cost numeric(10,2) NOT NULL DEFAULT 2200 CHECK (default_tailoring_cost >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.finance_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 5. OPERATING EXPENSES LOG
CREATE TABLE IF NOT EXISTS public.operating_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL,
  category text NOT NULL CHECK (
    category IN (
      'marketing',
      'packaging',
      'shipping_adjustments',
      'rent_utilities',
      'staff',
      'software',
      'tailoring_overhead',
      'other'
    )
  ),
  description text NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS operating_expenses_date_idx
  ON public.operating_expenses (expense_date DESC);

-- 6. ORDERS CREATED_AT INDEX FOR DATE-RANGE INSIGHTS QUERIES
CREATE INDEX IF NOT EXISTS orders_created_at_idx
  ON public.orders (created_at DESC);

-- 7. STRICT ADMIN-ONLY RLS & PRIVILEGES
REVOKE ALL ON TABLE public.product_costs FROM anon;
REVOKE ALL ON TABLE public.product_variant_costs FROM anon;
REVOKE ALL ON TABLE public.order_item_costs FROM anon;
REVOKE ALL ON TABLE public.finance_settings FROM anon;
REVOKE ALL ON TABLE public.operating_expenses FROM anon;

GRANT ALL ON TABLE public.product_costs TO service_role;
GRANT ALL ON TABLE public.product_variant_costs TO service_role;
GRANT ALL ON TABLE public.order_item_costs TO service_role;
GRANT ALL ON TABLE public.finance_settings TO service_role;
GRANT ALL ON TABLE public.operating_expenses TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_costs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_variant_costs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.order_item_costs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.operating_expenses TO authenticated;

ALTER TABLE public.product_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variant_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operating_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full product_costs" ON public.product_costs;
CREATE POLICY "Service role full product_costs"
  ON public.product_costs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admin full product_costs" ON public.product_costs;
CREATE POLICY "Admin full product_costs"
  ON public.product_costs FOR ALL USING (public.is_almera_admin()) WITH CHECK (public.is_almera_admin());

DROP POLICY IF EXISTS "Service role full product_variant_costs" ON public.product_variant_costs;
CREATE POLICY "Service role full product_variant_costs"
  ON public.product_variant_costs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admin full product_variant_costs" ON public.product_variant_costs;
CREATE POLICY "Admin full product_variant_costs"
  ON public.product_variant_costs FOR ALL USING (public.is_almera_admin()) WITH CHECK (public.is_almera_admin());

DROP POLICY IF EXISTS "Service role full order_item_costs" ON public.order_item_costs;
CREATE POLICY "Service role full order_item_costs"
  ON public.order_item_costs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admin full order_item_costs" ON public.order_item_costs;
CREATE POLICY "Admin full order_item_costs"
  ON public.order_item_costs FOR ALL USING (public.is_almera_admin()) WITH CHECK (public.is_almera_admin());

DROP POLICY IF EXISTS "Service role full finance_settings" ON public.finance_settings;
CREATE POLICY "Service role full finance_settings"
  ON public.finance_settings FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admin full finance_settings" ON public.finance_settings;
CREATE POLICY "Admin full finance_settings"
  ON public.finance_settings FOR ALL USING (public.is_almera_admin()) WITH CHECK (public.is_almera_admin());

DROP POLICY IF EXISTS "Service role full operating_expenses" ON public.operating_expenses;
CREATE POLICY "Service role full operating_expenses"
  ON public.operating_expenses FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Admin full operating_expenses" ON public.operating_expenses;
CREATE POLICY "Admin full operating_expenses"
  ON public.operating_expenses FOR ALL USING (public.is_almera_admin()) WITH CHECK (public.is_almera_admin());
