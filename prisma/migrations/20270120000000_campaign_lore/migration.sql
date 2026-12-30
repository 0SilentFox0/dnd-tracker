CREATE TABLE "campaign_lore" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "chapters" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_lore_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "campaign_lore_campaignId_key" ON "campaign_lore"("campaignId");

ALTER TABLE "campaign_lore" ADD CONSTRAINT "campaign_lore_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "campaign_lore" ENABLE ROW LEVEL SECURITY;
