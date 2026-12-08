-- Runner level, chosen by the person in Perfil (closed choice). 011_athlete_levels.sql adds
-- intermediate, the strength level and automatic changes.
-- NULL means not set, which the app treats as 'experienced': the heart-rate drift guardrail stays on.
-- Additive and idempotent (db/local/migrate.sh re-applies it). The existing users policies,
-- grants and demo guard already cover the new column: only the personal profile can change it.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS runner_level TEXT;

DO $$
BEGIN
    -- 011_athlete_levels.sql replaces this check with chk_users_athlete_levels.
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname IN ('chk_users_runner_level', 'chk_users_athlete_levels')
            AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT chk_users_runner_level
            CHECK (runner_level IS NULL OR runner_level IN ('beginner', 'experienced'));
    END IF;
END
$$;
