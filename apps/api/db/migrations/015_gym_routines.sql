-- Gym routine builder (RF-16, owner decisions of 2026-12-08) and the mark of a session done
-- on a day with a safety rest veto.
-- Additive and idempotent: compose re-applies migrations from 004 on to existing volumes
-- (db/local/migrate.sh), so every statement must be safe to run twice.
BEGIN;

ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS against_advice BOOLEAN NOT NULL DEFAULT false;

-- The exercises and their sets are always read and replaced as a whole; the API validates
-- them against the closed catalog (app/schemas/routines.py). `name` is generated or chosen
-- from a closed list, never typed.
CREATE TABLE IF NOT EXISTS gym_routines (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    position      SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 10),
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
    is_fixed_name BOOLEAN NOT NULL,
    exercises     JSONB NOT NULL CHECK (
        jsonb_typeof(exercises) = 'array' AND jsonb_array_length(exercises) BETWEEN 1 AND 12
    ),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_gym_routines_position UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE OR REPLACE TRIGGER trg_guard_demo_gym_routines
    BEFORE INSERT OR UPDATE OR DELETE ON gym_routines
    FOR EACH ROW EXECUTE FUNCTION guard_demo_immutability();

ALTER TABLE gym_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE gym_routines FORCE  ROW LEVEL SECURITY;

-- Same policies as the other per-user tables (001, section RLS).
DROP POLICY IF EXISTS pol_gym_routines_select ON gym_routines;
DROP POLICY IF EXISTS pol_gym_routines_insert ON gym_routines;
DROP POLICY IF EXISTS pol_gym_routines_update ON gym_routines;
DROP POLICY IF EXISTS pol_gym_routines_delete ON gym_routines;
CREATE POLICY pol_gym_routines_select ON gym_routines FOR SELECT TO dailyfitness_app
    USING (can_read_user_row(user_id));
CREATE POLICY pol_gym_routines_insert ON gym_routines FOR INSERT TO dailyfitness_app
    WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_gym_routines_update ON gym_routines FOR UPDATE TO dailyfitness_app
    USING (can_write_personal_row(user_id)) WITH CHECK (can_write_personal_row(user_id));
CREATE POLICY pol_gym_routines_delete ON gym_routines FOR DELETE TO dailyfitness_app
    USING (can_write_personal_row(user_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON gym_routines TO dailyfitness_app;

COMMIT;
