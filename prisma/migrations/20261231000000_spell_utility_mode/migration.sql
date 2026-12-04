-- Widen the check so out-of-combat utility spells can be stored (expand-only)
ALTER TABLE "spells" DROP CONSTRAINT IF EXISTS "spells_executionMode_check";
ALTER TABLE "spells" ADD CONSTRAINT "spells_executionMode_check" CHECK ("executionMode" IN ('native', 'manual', 'utility'));
