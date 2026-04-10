-- ============================================================
-- Life-OS — Complete Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- https://supabase.com/dashboard/project/_/sql
--
-- Tables created:
--   1. ledger                    — All financial transactions
--   2. debt_payments             — Partial payments against debts
--   3. budgets                   — Monthly spending limits per category
--   4. recurring_bills           — Bills that recur monthly
--   5. maintenance_items         — Vehicles/appliances to track
--   6. maintenance_logs          — Service history per item
--   7. water_filter_cartridges   — RO filter cartridge lifecycle
--   8. water_filter_changes      — Filter change history with cost
-- ============================================================

-- ============================================================
-- 1. LEDGER — Core financial transactions
-- ============================================================

CREATE TABLE IF NOT EXISTS ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_name text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Other',
  amount numeric(14,2) NOT NULL DEFAULT 0,
  quantity numeric(10,3) NOT NULL DEFAULT 1,
  transaction_type text NOT NULL DEFAULT 'expense'
    CHECK (transaction_type IN ('expense', 'income', 'debt_given', 'debt_taken')),
  entity_name text,                -- For debts: person name
  is_settled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own ledger" ON ledger;
CREATE POLICY "Users read own ledger"
  ON ledger FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own ledger" ON ledger;
CREATE POLICY "Users insert own ledger"
  ON ledger FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own ledger" ON ledger;
CREATE POLICY "Users update own ledger"
  ON ledger FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own ledger" ON ledger;
CREATE POLICY "Users delete own ledger"
  ON ledger FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 2. DEBT_PAYMENTS — Partial payments against debt entries
-- ============================================================

CREATE TABLE IF NOT EXISTS debt_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  ledger_id uuid NOT NULL REFERENCES ledger(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  note text,
  payment_date timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE debt_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own debt_payments" ON debt_payments;
CREATE POLICY "Users read own debt_payments"
  ON debt_payments FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own debt_payments" ON debt_payments;
CREATE POLICY "Users insert own debt_payments"
  ON debt_payments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own debt_payments" ON debt_payments;
CREATE POLICY "Users delete own debt_payments"
  ON debt_payments FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 3. BUDGETS — Monthly spending limits per category
-- ============================================================

CREATE TABLE IF NOT EXISTS budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  category text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(user_id, category)
);

ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own budgets" ON budgets;
CREATE POLICY "Users read own budgets"
  ON budgets FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own budgets" ON budgets;
CREATE POLICY "Users insert own budgets"
  ON budgets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own budgets" ON budgets;
CREATE POLICY "Users update own budgets"
  ON budgets FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own budgets" ON budgets;
CREATE POLICY "Users delete own budgets"
  ON budgets FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 4. RECURRING_BILLS — Monthly recurring bills
-- ============================================================

CREATE TABLE IF NOT EXISTS recurring_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  amount numeric(10,2) NOT NULL DEFAULT 0,
  due_day smallint NOT NULL DEFAULT 1
    CHECK (due_day >= 1 AND due_day <= 31),
  category text
);

ALTER TABLE recurring_bills ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own recurring_bills" ON recurring_bills;
CREATE POLICY "Users read own recurring_bills"
  ON recurring_bills FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own recurring_bills" ON recurring_bills;
CREATE POLICY "Users insert own recurring_bills"
  ON recurring_bills FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own recurring_bills" ON recurring_bills;
CREATE POLICY "Users update own recurring_bills"
  ON recurring_bills FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own recurring_bills" ON recurring_bills;
CREATE POLICY "Users delete own recurring_bills"
  ON recurring_bills FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 5. MAINTENANCE_ITEMS — Vehicles/appliances to track
-- ============================================================

CREATE TABLE IF NOT EXISTS maintenance_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'vehicle'
    CHECK (type IN ('vehicle', 'appliance')),
  last_service_date date NOT NULL DEFAULT CURRENT_DATE,
  service_interval_days integer NOT NULL DEFAULT 90
    CHECK (service_interval_days > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE maintenance_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own maintenance_items" ON maintenance_items;
CREATE POLICY "Users read own maintenance_items"
  ON maintenance_items FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own maintenance_items" ON maintenance_items;
CREATE POLICY "Users insert own maintenance_items"
  ON maintenance_items FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own maintenance_items" ON maintenance_items;
CREATE POLICY "Users update own maintenance_items"
  ON maintenance_items FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own maintenance_items" ON maintenance_items;
CREATE POLICY "Users delete own maintenance_items"
  ON maintenance_items FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 6. MAINTENANCE_LOGS — Service history per item
-- ============================================================

CREATE TABLE IF NOT EXISTS maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id uuid NOT NULL REFERENCES maintenance_items(id) ON DELETE CASCADE,
  service_date date NOT NULL DEFAULT CURRENT_DATE,
  cost numeric(10,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE maintenance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own maintenance_logs" ON maintenance_logs;
CREATE POLICY "Users read own maintenance_logs"
  ON maintenance_logs FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own maintenance_logs" ON maintenance_logs;
CREATE POLICY "Users insert own maintenance_logs"
  ON maintenance_logs FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own maintenance_logs" ON maintenance_logs;
CREATE POLICY "Users delete own maintenance_logs"
  ON maintenance_logs FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 7. WATER_FILTER_CARTRIDGES — RO filter lifecycle
-- ============================================================

CREATE TABLE IF NOT EXISTS water_filter_cartridges (
  id text NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  min_life_days smallint NOT NULL DEFAULT 90,
  max_life_days smallint NOT NULL DEFAULT 120,
  installed_date date NOT NULL DEFAULT CURRENT_DATE,
  last_changed_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (user_id, id)
);

ALTER TABLE water_filter_cartridges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users read own cartridges"
  ON water_filter_cartridges FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users insert own cartridges"
  ON water_filter_cartridges FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users update own cartridges"
  ON water_filter_cartridges FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users delete own cartridges"
  ON water_filter_cartridges FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- 8. WATER_FILTER_CHANGES — Change history with cost
-- ============================================================

CREATE TABLE IF NOT EXISTS water_filter_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cartridge_id text NOT NULL,
  changed_date date NOT NULL DEFAULT CURRENT_DATE,
  cost numeric(10,2),
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_cartridge
    FOREIGN KEY (user_id, cartridge_id)
    REFERENCES water_filter_cartridges(user_id, id)
    ON DELETE CASCADE
);

ALTER TABLE water_filter_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own filter changes" ON water_filter_changes;
CREATE POLICY "Users read own filter changes"
  ON water_filter_changes FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own filter changes" ON water_filter_changes;
CREATE POLICY "Users insert own filter changes"
  ON water_filter_changes FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own filter changes" ON water_filter_changes;
CREATE POLICY "Users delete own filter changes"
  ON water_filter_changes FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- NOTE: No seed data here. The app seeds water filter
-- cartridges automatically on first login.
-- ============================================================
