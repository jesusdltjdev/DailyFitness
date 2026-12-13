-- Training goal of the profile (ADR-012, CU-06): a closed goal, an optional race date, the weekdays
-- the athlete can train, the long-run day and whether there is a gym. All NULL for rows created
-- before this migration: 'not set'. They are set together or not at all, and the long-run day
-- is one of the training days. Whether a race date lies in the future is the API's rule (a CHECK
-- cannot depend on the clock). Additive and idempotent (db/local/migrate.sh re-applies it); the
-- existing users policies, grants and demo guard already cover the new columns: only the
-- personal profile can change them through the runtime role.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS training_goal TEXT,
    ADD COLUMN IF NOT EXISTS race_date DATE,
    ADD COLUMN IF NOT EXISTS training_weekdays TEXT[],
    ADD COLUMN IF NOT EXISTS long_run_day TEXT,
    ADD COLUMN IF NOT EXISTS gym_enabled BOOLEAN;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_users_training_goal' AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT chk_users_training_goal CHECK (
                training_goal IS NULL OR (
                    training_goal IN ('5k', '10k', 'half', 'marathon', 'hyrox', 'general_fitness')
                    AND training_weekdays IS NOT NULL
                    AND gym_enabled IS NOT NULL
                    AND cardinality(training_weekdays) BETWEEN 1 AND 7
                    AND training_weekdays <@ ARRAY['monday', 'tuesday', 'wednesday', 'thursday',
                        'friday', 'saturday', 'sunday']
                    AND (long_run_day IS NULL OR long_run_day = ANY (training_weekdays))
                    AND (race_date IS NULL OR training_goal <> 'general_fitness')
                )
            ),
            ADD CONSTRAINT chk_users_training_goal_unset CHECK (
                training_goal IS NOT NULL OR (
                    race_date IS NULL AND training_weekdays IS NULL
                    AND long_run_day IS NULL AND gym_enabled IS NULL
                )
            );
    END IF;
END
$$;
