ALTER TABLE "subscriptions" ADD COLUMN "currentPeriodStart" TIMESTAMP(3);

ALTER TABLE "stripe_events" ADD COLUMN "completedAt" TIMESTAMP(3);

UPDATE "stripe_events" SET "completedAt" = "processedAt" WHERE "completedAt" IS NULL;

ALTER TABLE "account_deletions" ADD COLUMN "trialUsed" BOOLEAN NOT NULL DEFAULT false;
