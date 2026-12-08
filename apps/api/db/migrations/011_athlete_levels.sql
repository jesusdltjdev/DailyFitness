-- Athlete levels per discipline (docs/core/11-ATHLETE_LEVELS_RESEARCH.md, owner decisions of
-- 2026-12-08): beginner, intermediate or experienced for running (runner_level) and strength
-- (strength_level). NULL keeps meaning 'experienced'. Per discipline: the date and origin of
-- the last change ('manual' from Perfil, 'auto' from app/domain/athlete_level.py) and the
-- level before an automatic change, so it can be undone.
-- Additive and idempotent (db/local/migrate.sh re-applies it). The only non-additive step
-- widens the runner_level check to admit 'intermediate': no row or value is removed. The
-- existing users policies, grants and demo guard already cover the new columns: only the
-- personal profile can change them through the runtime role.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS runner_level_origin TEXT,
    ADD COLUMN IF NOT EXISTS runner_level_changed_on DATE,
    ADD COLUMN IF NOT EXISTS runner_level_previous TEXT,
    ADD COLUMN IF NOT EXISTS strength_level TEXT,
    ADD COLUMN IF NOT EXISTS strength_level_origin TEXT,
    ADD COLUMN IF NOT EXISTS strength_level_changed_on DATE,
    ADD COLUMN IF NOT EXISTS strength_level_previous TEXT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_users_athlete_levels' AND conrelid = 'users'::regclass
    ) THEN
        -- Replaced by the wider check below, which also admits 'intermediate'.
        ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_runner_level;
        ALTER TABLE users
            ADD CONSTRAINT chk_users_athlete_levels CHECK (
                (runner_level IS NULL
                    OR runner_level IN ('beginner', 'intermediate', 'experienced'))
                AND (runner_level_previous IS NULL
                    OR runner_level_previous IN ('beginner', 'intermediate', 'experienced'))
                AND (runner_level_origin IS NULL OR runner_level_origin IN ('manual', 'auto'))
                AND (runner_level_origin IS DISTINCT FROM 'auto'
                    OR runner_level_previous IS NOT NULL)
                AND (strength_level IS NULL
                    OR strength_level IN ('beginner', 'intermediate', 'experienced'))
                AND (strength_level_previous IS NULL
                    OR strength_level_previous IN ('beginner', 'intermediate', 'experienced'))
                AND (strength_level_origin IS NULL
                    OR strength_level_origin IN ('manual', 'auto'))
                AND (strength_level_origin IS DISTINCT FROM 'auto'
                    OR strength_level_previous IS NOT NULL)
            );
    END IF;
END
$$;
