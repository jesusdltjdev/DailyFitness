-- Who set `workouts.is_interval`: the sync ('auto') or the athlete in the app ('manual'). A later
-- sync never replaces a manual value. Additive and idempotent (db/local/migrate.sh re-applies it);
-- the existing workouts policies, grants and demo guard already cover the column.
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS interval_origin TEXT NOT NULL DEFAULT 'auto'
        CHECK (interval_origin IN ('auto', 'manual'));
