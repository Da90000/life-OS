-- ============================================================
-- Shopping List + Inventory — Supabase Schema
-- Append this to full_schema.sql OR run standalone.
-- ============================================================

-- ============================================================
-- 9. INVENTORY — Product catalog with prices
-- ============================================================

CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Other',
  base_price numeric(14,2) NOT NULL DEFAULT 0,
  unit text,
  last_paid_price numeric(14,2),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own inventory" ON inventory;
CREATE POLICY "Users read own inventory"
  ON inventory FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own inventory" ON inventory;
CREATE POLICY "Users insert own inventory"
  ON inventory FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own inventory" ON inventory;
CREATE POLICY "Users update own inventory"
  ON inventory FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own inventory" ON inventory;
CREATE POLICY "Users delete own inventory"
  ON inventory FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 10. SHOPPING_LIST — Active shopping list items
-- ============================================================

CREATE TABLE IF NOT EXISTS shopping_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  inventory_item_id uuid REFERENCES inventory(id) ON DELETE SET NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Other',
  base_price numeric(14,2) NOT NULL DEFAULT 0,
  manual_price numeric(14,2),
  last_paid_price numeric(14,2),
  quantity numeric(10,3) NOT NULL DEFAULT 1,
  unit text,
  base_unit text,
  converted_quantity numeric(10,3),
  note text,
  purchased boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE shopping_list ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own shopping_list" ON shopping_list;
CREATE POLICY "Users read own shopping_list"
  ON shopping_list FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own shopping_list" ON shopping_list;
CREATE POLICY "Users insert own shopping_list"
  ON shopping_list FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own shopping_list" ON shopping_list;
CREATE POLICY "Users update own shopping_list"
  ON shopping_list FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own shopping_list" ON shopping_list;
CREATE POLICY "Users delete own shopping_list"
  ON shopping_list FOR DELETE TO authenticated
  USING (user_id = auth.uid());
