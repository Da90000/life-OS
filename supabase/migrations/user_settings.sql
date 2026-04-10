-- ============================================================
-- 12. USER_SETTINGS — Stores currency preferences
-- ============================================================

CREATE TABLE IF NOT EXISTS user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  currency_code text NOT NULL DEFAULT 'BDT',
  currency_symbol text NOT NULL DEFAULT '৳',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(user_id)
);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own user settings" ON user_settings;
CREATE POLICY "Users read own user settings"
  ON user_settings FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own user settings" ON user_settings;
CREATE POLICY "Users insert own user settings"
  ON user_settings FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own user settings" ON user_settings;
CREATE POLICY "Users update own user settings"
  ON user_settings FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own user settings" ON user_settings;
CREATE POLICY "Users delete own user settings"
  ON user_settings FOR DELETE TO authenticated
  USING (user_id = auth.uid());
