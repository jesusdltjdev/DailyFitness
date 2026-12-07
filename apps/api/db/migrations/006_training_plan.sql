-- RF-14: the executable session of each prescription and the 4-week training plan.
-- Additive and idempotent: compose re-applies migrations from 004 on to existing volumes
-- (db/local/migrate.sh), so every statement must be safe to run twice.
BEGIN;

ALTER TABLE daily_prescriptions
    ADD COLUMN IF NOT EXISTS training_session JSONB
        CHECK (training_session IS NULL OR jsonb_typeof(training_session) = 'object');

-- One plan of 4 weeks from a Monday. Days live in `weeks`, validated by Pydantic before
-- insert; the plan is the source of each day's planned session kind.
CREATE TABLE IF NOT EXISTS training_plans (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    start_date        DATE NOT NULL CHECK (EXTRACT(ISODOW FROM start_date) = 1),
    source_mode       prescription_source_mode NOT NULL,
    weeks             JSONB NOT NULL
        CHECK (jsonb_typeof(weeks) = 'array' AND jsonb_array_length(weeks) = 4),
    citations         JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(citations) = 'array'),
    template_keys     TEXT[] NOT NULL DEFAULT '{}',
    ai_disclaimer     TEXT NOT NULL DEFAULT 'Generado por IA · Orientación deportiva, no consejo médico',
    llm_provider      TEXT NOT NULL CHECK (llm_provider IN ('gemini', 'openai', 'local_openai_compatible')),
    llm_model         TEXT NOT NULL CHECK (char_length(llm_model) BETWEEN 2 AND 100),
    from_fallback     BOOLEAN NOT NULL DEFAULT false,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_training_plans_user_start_mode UNIQUE (user_id, start_date, source_mode)
);

CREATE INDEX IF NOT EXISTS idx_training_plans_lookup
    ON training_plans (user_id, start_date DESC);

CREATE OR REPLACE TRIGGER trg_guard_demo_training_plans
    BEFORE INSERT OR UPDATE OR DELETE ON training_plans
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

ALTER TABLE training_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_plans FORCE  ROW LEVEL SECURITY;

-- Same policies as the other per-user tables (001, section RLS).
DROP POLICY IF EXISTS pol_training_plans_select ON training_plans;
DROP POLICY IF EXISTS pol_training_plans_insert ON training_plans;
DROP POLICY IF EXISTS pol_training_plans_update ON training_plans;
DROP POLICY IF EXISTS pol_training_plans_delete ON training_plans;
CREATE POLICY pol_training_plans_select ON training_plans FOR SELECT TO dailyfitness_app
    USING (can_read_user_row(user_id));
CREATE POLICY pol_training_plans_insert ON training_plans FOR INSERT TO dailyfitness_app
    WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_training_plans_update ON training_plans FOR UPDATE TO dailyfitness_app
    USING (can_write_personal_row(user_id)) WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_training_plans_delete ON training_plans FOR DELETE TO dailyfitness_app
    USING (can_write_personal_row(user_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON training_plans TO dailyfitness_app;

COMMIT;
