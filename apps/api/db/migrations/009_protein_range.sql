-- Protein target per math engine section 2.6: 1.6-2.2 g/kg, up to 2.4 in a calorie deficit
-- (goal_delta_kcal < 0). Stored values are first clamped into the range (no rows are removed),
-- then the wider check from 001 is replaced. Additive and idempotent (db/local/migrate.sh
-- re-applies it).
BEGIN;

UPDATE users
SET protein_g_per_kg = LEAST(
        GREATEST(protein_g_per_kg, 1.60),
        CASE WHEN goal_delta_kcal < 0 THEN 2.40 ELSE 2.20 END
    )
WHERE protein_g_per_kg < 1.60
   OR protein_g_per_kg > CASE WHEN goal_delta_kcal < 0 THEN 2.40 ELSE 2.20 END;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_protein_g_per_kg_check;
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_protein_range;
ALTER TABLE users
    ADD CONSTRAINT chk_users_protein_range CHECK (
        protein_g_per_kg >= 1.60
        AND protein_g_per_kg <= CASE WHEN goal_delta_kcal < 0 THEN 2.40 ELSE 2.20 END
    );

COMMIT;
