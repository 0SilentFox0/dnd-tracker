-- AlterTable
ALTER TABLE "world_location_pages" ALTER COLUMN "markerId" DROP NOT NULL;
ALTER TABLE "world_location_pages" ADD COLUMN "enemyPinId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "world_location_pages_enemyPinId_key" ON "world_location_pages"("enemyPinId");

-- AddForeignKey
ALTER TABLE "world_location_pages" ADD CONSTRAINT "world_location_pages_enemyPinId_fkey" FOREIGN KEY ("enemyPinId") REFERENCES "world_enemy_pins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A page belongs to exactly one subject: a marker or an enemy pin
ALTER TABLE "world_location_pages" ADD CONSTRAINT "world_location_pages_subject_one" CHECK (("markerId" IS NOT NULL)::int + ("enemyPinId" IS NOT NULL)::int = 1);
