-- ============================================================
-- 11. AI_SETTINGS — Stores encrypted API keys per user
-- ============================================================

CREATE TABLE IF NOT EXISTS ai_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  provider text NOT NULL DEFAULT 'google',
  api_key text NOT NULL DEFAULT '',
  model_name text NOT NULL DEFAULT 'gemini-1.5-flash',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(user_id)
);

ALTER TABLE ai_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own ai settings" ON ai_settings;
CREATE POLICY "Users read own ai settings"
  ON ai_settings FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users insert own ai settings" ON ai_settings;
CREATE POLICY "Users insert own ai settings"
  ON ai_settings FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users update own ai settings" ON ai_settings;
CREATE POLICY "Users update own ai settings"
  ON ai_settings FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users delete own ai settings" ON ai_settings;
CREATE POLICY "Users delete own ai settings"
  ON ai_settings FOR DELETE TO authenticated
  USING (user_id = auth.uid());
