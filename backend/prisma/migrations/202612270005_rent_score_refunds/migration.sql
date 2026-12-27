CREATE TYPE "RentScoreRefundStatus" AS ENUM ('REQUESTED', 'PROCESSING', 'REFUNDED', 'FAILED', 'DECLINED');

CREATE TABLE "RentScoreRefundRequest" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "requestedByAccountId" TEXT NOT NULL,
  "reviewedByUserId" TEXT,
  "status" "RentScoreRefundStatus" NOT NULL DEFAULT 'REQUESTED',
  "reason" VARCHAR(500) NOT NULL,
  "adminNote" VARCHAR(500),
  "providerReference" VARCHAR(160),
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "refundedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RentScoreRefundRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RentScoreRefundRequest_paymentId_key" ON "RentScoreRefundRequest"("paymentId");
CREATE INDEX "RentScoreRefundRequest_status_createdAt_idx" ON "RentScoreRefundRequest"("status", "createdAt");
CREATE INDEX "RentScoreRefundRequest_requestedByAccountId_createdAt_idx" ON "RentScoreRefundRequest"("requestedByAccountId", "createdAt");

ALTER TABLE "RentScoreRefundRequest"
  ADD CONSTRAINT "RentScoreRefundRequest_paymentId_fkey"
  FOREIGN KEY ("paymentId") REFERENCES "RentScorePayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RentScoreRefundRequest"
  ADD CONSTRAINT "RentScoreRefundRequest_requestedByAccountId_fkey"
  FOREIGN KEY ("requestedByAccountId") REFERENCES "PublicAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RentScoreRefundRequest"
  ADD CONSTRAINT "RentScoreRefundRequest_reviewedByUserId_fkey"
  FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
