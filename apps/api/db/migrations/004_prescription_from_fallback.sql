-- Marks prescriptions served by the deterministic fallback instead of the LLM draft.
ALTER TABLE daily_prescriptions
    ADD COLUMN IF NOT EXISTS from_fallback BOOLEAN NOT NULL DEFAULT false;
