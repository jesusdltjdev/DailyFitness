-- Weight log and in-app profile editing (owner decision 2026-12-08).
-- Additive and idempotent: compose re-applies migrations from 004 on to existing volumes
-- (db/local/migrate.sh), so every statement must be safe to run twice.
BEGIN;

ALTER TABLE users
    -- A maximum heart rate typed in Perfil is never overwritten by the Garmin sync.
    ADD COLUMN IF NOT EXISTS hr_max_manual     BOOLEAN NOT NULL DEFAULT false,
    -- Once set, db/local/migrate.sh stops re-applying the local profile figures.
    ADD COLUMN IF NOT EXISTS profile_edited_at TIMESTAMPTZ;

-- One entry per athlete and date. users.weight_kg mirrors the latest one.
CREATE TABLE IF NOT EXISTS weight_logs (
    user_id       TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    measured_on   DATE NOT NULL,
    weight_kg     NUMERIC(5,2) NOT NULL CHECK (weight_kg > 30.0 AND weight_kg < 250.0),
    body_fat_pct  NUMERIC(4,1) CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 3.0 AND 60.0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, measured_on)
);

CREATE OR REPLACE TRIGGER trg_guard_demo_weight_logs
    BEFORE INSERT OR UPDATE OR DELETE ON weight_logs
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

ALTER TABLE weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_logs FORCE  ROW LEVEL SECURITY;

-- Same policies as the other per-user tables (001, section RLS).
DROP POLICY IF EXISTS pol_weight_logs_select ON weight_logs;
DROP POLICY IF EXISTS pol_weight_logs_insert ON weight_logs;
DROP POLICY IF EXISTS pol_weight_logs_update ON weight_logs;
DROP POLICY IF EXISTS pol_weight_logs_delete ON weight_logs;
CREATE POLICY pol_weight_logs_select ON weight_logs FOR SELECT TO dailyfitness_app
    USING (can_read_user_row(user_id));
CREATE POLICY pol_weight_logs_insert ON weight_logs FOR INSERT TO dailyfitness_app
    WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_weight_logs_update ON weight_logs FOR UPDATE TO dailyfitness_app
    USING (can_write_personal_row(user_id)) WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_weight_logs_delete ON weight_logs FOR DELETE TO dailyfitness_app
    USING (can_write_personal_row(user_id));

-- The application only adds and replaces entries.
GRANT SELECT, INSERT, UPDATE ON weight_logs TO dailyfitness_app;

COMMIT;
