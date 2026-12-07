-- Route, kilometre splits and series of a recorded run. Inherits the RLS of `workouts`.
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS run_detail JSONB
        CHECK (run_detail IS NULL OR jsonb_typeof(run_detail) = 'object');
