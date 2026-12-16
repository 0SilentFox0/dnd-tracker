-- CreateTable
CREATE TABLE "plan_grants" (
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "grantedBy" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_grants_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "plan_grants" ADD CONSTRAINT "plan_grants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "plan_grants" ENABLE ROW LEVEL SECURITY;
