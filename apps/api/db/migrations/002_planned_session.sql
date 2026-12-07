-- Inputs of the session planned for a day. The calorie budget needs them before any
-- prescription exists; they sit next to planned_day_fueling_profile.
ALTER TABLE daily_nutrition_logs
    ADD COLUMN planned_workout_kcal NUMERIC(6,1) NOT NULL DEFAULT 0
        CHECK (planned_workout_kcal >= 0.0 AND planned_workout_kcal <= 6000.0),
    ADD COLUMN planned_run_duration_min NUMERIC(5,1) NOT NULL DEFAULT 0
        CHECK (planned_run_duration_min >= 0.0 AND planned_run_duration_min <= 600.0);
