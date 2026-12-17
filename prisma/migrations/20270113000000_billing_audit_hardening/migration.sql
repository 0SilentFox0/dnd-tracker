ALTER TABLE "subscriptions" ADD COLUMN "currentPeriodStart" TIMESTAMP(3);

ALTER TABLE "stripe_events" ADD COLUMN "completedAt" TIMESTAMP(3);

UPDATE "stripe_events" SET "completedAt" = "processedAt" WHERE "completedAt" IS NULL;

ALTER TABLE "account_deletions" ADD COLUMN "trialUsed" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "account_deletions" ADD COLUMN "userId" TEXT;

CREATE INDEX "account_deletions_userId_idx" ON "account_deletions"("userId");

ALTER TABLE "subscriptions" ADD COLUMN "lastResyncAt" TIMESTAMP(3);
