CREATE TYPE "IdentityVerificationAttemptStatus" AS ENUM (
  'STARTED',
  'PENDING',
  'VERIFIED',
  'FAILED',
  'ABANDONED',
  'MANUAL_REVIEW',
  'SANDBOX_COMPLETED'
);

CREATE TABLE "IdentityVerificationAttempt" (
  "id" TEXT NOT NULL,
  "publicAccountId" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'DOJAH',
  "providerMode" TEXT NOT NULL,
  "providerReferenceId" TEXT,
  "providerUcode" TEXT,
  "status" "IdentityVerificationAttemptStatus" NOT NULL DEFAULT 'STARTED',
  "consentedAt" TIMESTAMP(3) NOT NULL,
  "consentVersion" TEXT NOT NULL,
  "failureCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "IdentityVerificationAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "IdentityVerificationAttempt_providerReferenceId_key"
ON "IdentityVerificationAttempt"("providerReferenceId");

CREATE INDEX "IdentityVerificationAttempt_publicAccountId_createdAt_idx"
ON "IdentityVerificationAttempt"("publicAccountId", "createdAt");

CREATE INDEX "IdentityVerificationAttempt_publicAccountId_status_idx"
ON "IdentityVerificationAttempt"("publicAccountId", "status");

ALTER TABLE "IdentityVerificationAttempt"
ADD CONSTRAINT "IdentityVerificationAttempt_publicAccountId_fkey"
FOREIGN KEY ("publicAccountId") REFERENCES "PublicAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prior self-submissions were marked verified without an external check. Remove
-- their unsupported score events and clear the submitted identifier values.
DELETE FROM "RentScoreEvent" AS event
USING "RentScoreRule" AS rule, "PublicAccount" AS account
WHERE event."ruleId" = rule."id"
  AND event."publicAccountId" = account."id"
  AND rule."code" = 'GOVERNMENT_ID_VERIFIED'
  AND account."identityReviewStatus" = 'APPROVED'
  AND account."identityReviewedByUserId" IS NULL;

UPDATE "PublicAccount"
SET "identityReviewStatus" = 'NOT_SUBMITTED',
    "identityReviewedAt" = NULL,
    "identityReviewedByUserId" = NULL,
    "identityReviewComment" = NULL,
    "identityVerificationType" = NULL,
    "identitySubmittedAt" = NULL,
    "nin" = NULL,
    "ninVerifiedAt" = NULL,
    "bvn" = NULL,
    "bvnVerifiedAt" = NULL
WHERE "identityReviewStatus" = 'APPROVED'
  AND "identityReviewedByUserId" IS NULL;
