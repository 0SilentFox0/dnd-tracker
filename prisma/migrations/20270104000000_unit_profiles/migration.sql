CREATE TABLE "unit_profiles" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "lore" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "facts" JSONB NOT NULL DEFAULT '{"tags":[],"fields":[],"text":{"type":"doc","content":[]}}',
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "unit_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "unit_profiles_campaignId_unitId_key" ON "unit_profiles"("campaignId", "unitId");

ALTER TABLE "unit_profiles" ADD CONSTRAINT "unit_profiles_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "unit_profiles" ENABLE ROW LEVEL SECURITY;

-- no FK on sourceCampaignId, as on the other *_base tables
CREATE TABLE "unit_profiles_base" (
    "sourceCampaignId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "lore" JSONB NOT NULL,
    "facts" JSONB NOT NULL,
    "gallery" JSONB NOT NULL,
    "validFrom" INTEGER NOT NULL,
    "validTo" INTEGER,
    CONSTRAINT "unit_profiles_base_pkey" PRIMARY KEY ("sourceCampaignId", "unitId", "validFrom")
);

CREATE INDEX "unit_profiles_base_sourceCampaignId_validFrom_validTo_idx" ON "unit_profiles_base"("sourceCampaignId", "validFrom", "validTo");

ALTER TABLE "unit_profiles_base" ENABLE ROW LEVEL SECURITY;
