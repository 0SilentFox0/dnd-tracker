-- AlterTable
ALTER TABLE "campaigns" ADD COLUMN     "demoOwnerId" TEXT,
ADD COLUMN     "demoSeenAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_demoOwnerId_key" ON "campaigns"("demoOwnerId");

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_demoOwnerId_fkey" FOREIGN KEY ("demoOwnerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
