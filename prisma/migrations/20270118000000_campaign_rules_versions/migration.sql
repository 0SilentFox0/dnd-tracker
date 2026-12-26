CREATE TABLE "campaign_rules_versions" (
    "campaignId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "rules" JSONB NOT NULL,
    "rulesHash" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "changed" JSONB NOT NULL DEFAULT '[]',
    "source" TEXT NOT NULL,
    "restoredFrom" INTEGER,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "campaign_rules_versions_pkey" PRIMARY KEY ("campaignId", "number"),
    CONSTRAINT "campaign_rules_versions_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "campaign_rules_versions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "campaign_rules_versions_authorId_idx" ON "campaign_rules_versions"("authorId");
ALTER TABLE "campaign_rules_versions" ENABLE ROW LEVEL SECURITY;
