-- ============================================================
-- Water Filter Cartridge Tracker — Supabase Migration
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- https://supabase.com/dashboard/project/_/sql
-- ============================================================

-- 1. Cartridges table (the 5 filter types + their lifecycle data)
CREATE TABLE IF NOT EXISTS water_filter_cartridges (
  id text PRIMARY KEY,                        -- e.g. 'pp-sediment', 'gac', etc.
  user_id uuid NOT NULL DEFAULT auth.uid(),   -- owner
  name text NOT NULL,
  min_life_days smallint NOT NULL DEFAULT 90,
  max_life_days smallint NOT NULL DEFAULT 120,
  installed_date date NOT NULL DEFAULT CURRENT_DATE,
  last_changed_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(user_id, id)
);

-- 2. Change history log (one row per filter change event)
CREATE TABLE IF NOT EXISTS water_filter_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cartridge_id text NOT NULL,                 -- FK to water_filter_cartridges.id
  changed_date date NOT NULL DEFAULT CURRENT_DATE,
  cost numeric(10,2),                         -- optional cost
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT fk_cartridge
    FOREIGN KEY (user_id, cartridge_id)
    REFERENCES water_filter_cartridges(user_id, id)
    ON DELETE CASCADE
);

-- ============================================================
-- Row Level Security — scoped to auth.uid()
-- ============================================================

-- Cartridges RLS
ALTER TABLE water_filter_cartridges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users read own cartridges"
  ON water_filter_cartridges FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users insert own cartridges"
  ON water_filter_cartridges FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users update own cartridges"
  ON water_filter_cartridges FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own cartridges" ON water_filter_cartridges;
CREATE POLICY "Users delete own cartridges"
  ON water_filter_cartridges FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Changes RLS
ALTER TABLE water_filter_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own changes" ON water_filter_changes;
CREATE POLICY "Users read own changes"
  ON water_filter_changes FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own changes" ON water_filter_changes;
CREATE POLICY "Users insert own changes"
  ON water_filter_changes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own changes" ON water_filter_changes;
CREATE POLICY "Users delete own changes"
  ON water_filter_changes FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ============================================================
-- Seed default cartridges for the current user
-- Run this ONCE after creating the tables.
-- It inserts the 5 default filters with today as install date.
-- ============================================================

INSERT INTO water_filter_cartridges (id, name, min_life_days, max_life_days)
VALUES
  ('pp-sediment',  'PP Sediment',  90,  120),
  ('gac',          'GAC',          150, 180),
  ('cto',          'CTO',          150, 180),
  ('ro-membrane',  'RO Membrane',  365, 540),
  ('post-carbon',  'Post Carbon',  270, 365)
ON CONFLICT (user_id, id) DO NOTHING;
