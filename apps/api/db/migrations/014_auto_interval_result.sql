-- Keeps what the sync detected next to `workouts.is_interval`, so a manual mark can be undone
-- without the laps (they are not stored). NULL means the automatic result is unknown (rows marked
-- by hand before this column). Additive and idempotent (db/local/migrate.sh re-applies it); the
-- existing workouts policies, grants and demo guard already cover the column.
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS auto_is_interval BOOLEAN;

UPDATE workouts SET auto_is_interval = is_interval
WHERE interval_origin = 'auto' AND auto_is_interval IS NULL;
