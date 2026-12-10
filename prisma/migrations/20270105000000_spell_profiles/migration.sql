CREATE TABLE "spell_profiles" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "spellId" TEXT NOT NULL,
    "lore" JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
    "facts" JSONB NOT NULL DEFAULT '{"tags":[],"fields":[],"text":{"type":"doc","content":[]}}',
    "gallery" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "spell_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "spell_profiles_campaignId_spellId_key" ON "spell_profiles"("campaignId", "spellId");

ALTER TABLE "spell_profiles" ADD CONSTRAINT "spell_profiles_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "spell_profiles" ENABLE ROW LEVEL SECURITY;

-- no FK on sourceCampaignId, as on the other *_base tables
CREATE TABLE "spell_profiles_base" (
    "sourceCampaignId" TEXT NOT NULL,
    "spellId" TEXT NOT NULL,
    "lore" JSONB NOT NULL,
    "facts" JSONB NOT NULL,
    "gallery" JSONB NOT NULL,
    "validFrom" INTEGER NOT NULL,
    "validTo" INTEGER,
    CONSTRAINT "spell_profiles_base_pkey" PRIMARY KEY ("sourceCampaignId", "spellId", "validFrom")
);

CREATE INDEX "spell_profiles_base_sourceCampaignId_validFrom_validTo_idx" ON "spell_profiles_base"("sourceCampaignId", "validFrom", "validTo");

ALTER TABLE "spell_profiles_base" ENABLE ROW LEVEL SECURITY;
