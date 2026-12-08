-- Gym sessions synced from the watch without an RPE are stored unrated ('sin valorar') and rated
-- later in the app. They stay out of every load figure until then.
-- Additive and idempotent (db/local/migrate.sh re-applies it). The range CHECK on srpe stays
-- (a CHECK accepts NULL) and a new one allows NULL for strength only. The existing workouts
-- policies, grants and demo guard already cover both columns.
ALTER TABLE workouts
    ALTER COLUMN srpe DROP NOT NULL;

-- A rating given in the app is never replaced by a later sync.
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS srpe_rated_in_app BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_workouts_unrated_strength' AND conrelid = 'workouts'::regclass
    ) THEN
        ALTER TABLE workouts
            ADD CONSTRAINT chk_workouts_unrated_strength
            CHECK (srpe IS NOT NULL OR discipline = 'strength');
    END IF;
END
$$;
