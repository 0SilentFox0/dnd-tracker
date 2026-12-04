-- AlterTable
ALTER TABLE "campaigns" ADD COLUMN "gameMinutes" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "characters" ADD COLUMN "sheetEffects" JSONB NOT NULL DEFAULT '[]';
