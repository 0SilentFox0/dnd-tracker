ALTER TABLE "world_sessions" ADD COLUMN "summary" JSONB, ADD COLUMN "startState" JSONB,
  ADD COLUMN "endReason" TEXT, ADD COLUMN "startedById" TEXT;

ALTER TABLE "world_sessions" ADD CONSTRAINT "world_sessions_startedById_fkey"
  FOREIGN KEY ("startedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "character_logs_campaignId_createdAt_idx" ON "character_logs"("campaignId","createdAt");
CREATE INDEX "inventory_log_campaignId_createdAt_idx" ON "inventory_log"("campaignId","createdAt");
CREATE INDEX "world_sessions_startedById_idx" ON "world_sessions"("startedById");
