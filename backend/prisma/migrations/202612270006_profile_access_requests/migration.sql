CREATE TYPE "RenterProfileAccessStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'REVOKED', 'EXPIRED');
CREATE TYPE "RenterProfileAccessEventType" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'REVOKED', 'ACCESSED', 'EXPIRED');

CREATE TABLE "RenterProfileAccessRequest" (
    "id" TEXT NOT NULL,
    "renterAccountId" TEXT NOT NULL,
    "requesterAccountId" TEXT NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "RenterProfileAccessStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RenterProfileAccessRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RenterProfileAccessEvent" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "actorAccountId" TEXT,
    "eventType" "RenterProfileAccessEventType" NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RenterProfileAccessEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RenterProfileAccessRequest_renterAccountId_status_requestedAt_idx" ON "RenterProfileAccessRequest"("renterAccountId", "status", "requestedAt");
CREATE INDEX "RenterProfileAccessRequest_requesterAccountId_status_requestedAt_idx" ON "RenterProfileAccessRequest"("requesterAccountId", "status", "requestedAt");
CREATE INDEX "RenterProfileAccessRequest_expiresAt_status_idx" ON "RenterProfileAccessRequest"("expiresAt", "status");
CREATE INDEX "RenterProfileAccessEvent_requestId_createdAt_idx" ON "RenterProfileAccessEvent"("requestId", "createdAt");
CREATE INDEX "RenterProfileAccessEvent_actorAccountId_createdAt_idx" ON "RenterProfileAccessEvent"("actorAccountId", "createdAt");

ALTER TABLE "RenterProfileAccessRequest" ADD CONSTRAINT "RenterProfileAccessRequest_renterAccountId_fkey" FOREIGN KEY ("renterAccountId") REFERENCES "PublicAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenterProfileAccessRequest" ADD CONSTRAINT "RenterProfileAccessRequest_requesterAccountId_fkey" FOREIGN KEY ("requesterAccountId") REFERENCES "PublicAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenterProfileAccessEvent" ADD CONSTRAINT "RenterProfileAccessEvent_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "RenterProfileAccessRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RenterProfileAccessEvent" ADD CONSTRAINT "RenterProfileAccessEvent_actorAccountId_fkey" FOREIGN KEY ("actorAccountId") REFERENCES "PublicAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;
