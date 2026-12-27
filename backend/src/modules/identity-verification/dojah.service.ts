import { AppError } from "../../common/errors/AppError";
import { env } from "../../config/env";
import { prisma } from "../../prisma/client";
import { replaceRentScoreEventsByCodes } from "../rent-score/rent-score.service";
import { notifyUser } from "../notifications/notifications.service";

const CONSENT_VERSION = "nin-verification-2026-12-27";
const DOJAH_TIMEOUT_MS = 30_000;
const ACTIVE_STATUSES = ["STARTED", "PENDING"] as const;

type DojahEntity = {
  ucode?: unknown;
  reference_id?: unknown;
  verification_status?: unknown;
};
type DojahResult = {
  entity?: DojahEntity;
  reference_id?: unknown;
  verification_status?: unknown;
  status?: unknown;
  id_type?: unknown;
  verification_type?: unknown;
  data?: unknown;
};

function ensureDojahConfigured() {
  if (!env.DOJAH_APP_ID || !env.DOJAH_SECRET_KEY) {
    throw new AppError(`Dojah ${env.DOJAH_MODE} credentials are not configured`, 503, "IDENTITY_PROVIDER_NOT_CONFIGURED");
  }
}

function dojahBaseUrl() {
  return env.DOJAH_MODE === "production" ? "https://api.dojah.io" : "https://sandbox.dojah.io";
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function classifyDojahNinResult(result: unknown, providerMode: string) {
  const root = record(result);
  const rawStatus = root?.verification_status;
  const status = attemptStatus(rawStatus, providerMode);
  if (providerMode === "sandbox") return status;
  if (status !== "VERIFIED") return status;

  const checks = record(root?.data);
  const governmentData = record(checks?.government_data);
  const governmentRecord = record(governmentData?.data);
  const selfie = record(checks?.selfie);
  const idType = String(root?.id_type ?? root?.verification_type ?? "").toUpperCase();
  const passed = root?.status === true
    && idType === "NIN"
    && governmentData?.status === true
    && Boolean(governmentRecord?.nin)
    && selfie?.status === true;
  return passed ? "VERIFIED" as const : "FAILED" as const;
}

async function applyAttemptStatus(attemptId: string, status: "VERIFIED" | "FAILED" | "ABANDONED" | "MANUAL_REVIEW" | "SANDBOX_COMPLETED" | "PENDING") {
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "IdentityVerificationAttempt" WHERE "id" = ${attemptId} FOR UPDATE`;
    const attempt = await tx.identityVerificationAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt) return null;
    if (["VERIFIED", "FAILED", "ABANDONED", "SANDBOX_COMPLETED"].includes(attempt.status)) return attempt.status;
    if (attempt.status === status) return attempt.status;

    await tx.identityVerificationAttempt.update({
      where: { id: attempt.id },
      data: { status, completedAt: status === "PENDING" ? null : now }
    });

    if (status === "VERIFIED" && attempt.providerMode === "production") {
      const account = await tx.publicAccount.update({
        where: { id: attempt.publicAccountId },
        data: {
          identityVerificationType: "NIN",
          identitySubmittedAt: attempt.createdAt,
          identityReviewStatus: "APPROVED",
          identityReviewedAt: now,
          identityReviewedByUserId: null,
          identityReviewComment: null,
          ninVerifiedAt: now
        },
        select: { id: true }
      });
      await replaceRentScoreEventsByCodes({
        publicAccountId: account.id,
        tx,
        codes: ["GOVERNMENT_ID_VERIFIED"],
        newEvent: {
          ruleCode: "GOVERNMENT_ID_VERIFIED",
          occurredAt: now,
          sourceNote: "NIN verification passed through Dojah"
        }
      });
      await notifyUser({
        db: tx,
        recipientAccountId: account.id,
        event: "IDENTITY_REVIEW",
        eventKey: `dojah-nin-verified:${attempt.id}`,
        title: "NIN verification complete",
        message: "Your RentSure profile is now active. You can share it with landlords and agents when you choose.",
        actionUrl: "/account/renter/profile"
      });
    }
    return status;
  });
}

async function dojahRequest(path: string, init: RequestInit) {
  ensureDojahConfigured();
  let response: Response;
  try {
    response = await fetch(`${dojahBaseUrl()}${path}`, {
      ...init,
      headers: {
        Authorization: env.DOJAH_SECRET_KEY,
        AppId: env.DOJAH_APP_ID,
        "Content-Type": "application/json",
        ...init.headers
      },
      signal: AbortSignal.timeout(DOJAH_TIMEOUT_MS)
    });
  } catch {
    throw new AppError("Identity verification provider is temporarily unavailable", 503, "IDENTITY_PROVIDER_UNAVAILABLE");
  }

  if (!response.ok) {
    throw new AppError("Identity verification could not be started or refreshed", 502, "IDENTITY_PROVIDER_ERROR");
  }
  try {
    return (await response.json()) as DojahResult;
  } catch {
    throw new AppError("Identity verification provider returned an invalid response", 502, "IDENTITY_PROVIDER_INVALID_RESPONSE");
  }
}

function attemptStatus(raw: unknown, providerMode: string) {
  const normalized = String(raw ?? "").trim().toLowerCase().replace(/[ -]+/g, "_");
  switch (normalized) {
    case "ongoing":
    case "pending":
      return "PENDING" as const;
    case "completed":
    case "verified":
    case "approved":
    case "success":
      return providerMode === "sandbox" ? "SANDBOX_COMPLETED" as const : "VERIFIED" as const;
    case "failed":
    case "abandoned":
      return normalized === "failed" ? "FAILED" as const : "ABANDONED" as const;
    case "manual_review":
    case "review":
      return "MANUAL_REVIEW" as const;
    default:
      return "PENDING" as const;
  }
}

export async function startDojahNinVerification(input: { publicAccountId: string; consent: boolean }) {
  if (!input.consent) {
    throw new AppError("Consent is required before identity verification", 400, "IDENTITY_CONSENT_REQUIRED");
  }
  ensureDojahConfigured();

  const account = await prisma.publicAccount.findFirst({
    where: { id: input.publicAccountId, accountType: "RENTER" },
    select: { id: true, ninVerifiedAt: true, identityVerificationType: true, identityReviewStatus: true }
  });
  if (!account) throw new AppError("Renter account not found", 404, "RENTER_NOT_FOUND");
  if (account.ninVerifiedAt || (account.identityVerificationType === "NIN" && account.identityReviewStatus === "APPROVED")) {
    throw new AppError("Your NIN is already verified and your profile is active", 409, "PROFILE_ALREADY_ACTIVE");
  }

  const activationPayments = await prisma.rentScorePayment.findMany({
    where: { requestedByAccountId: account.id, proposedRenterId: null, status: "SUCCEEDED" },
    select: { metadata: true },
    orderBy: { createdAt: "desc" },
    take: 50
  });
  const hasConfirmedActivation = activationPayments.some((payment) => {
    const metadata = payment.metadata;
    return Boolean(metadata && typeof metadata === "object" && !Array.isArray(metadata) && metadata.purpose === "PROFILE_ACTIVATION");
  });
  if (!hasConfirmedActivation) {
    throw new AppError("Complete the RentSure profile activation payment before starting identity verification", 402, "PROFILE_ACTIVATION_PAYMENT_REQUIRED");
  }

  const reserved = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "PublicAccount" WHERE "id" = ${account.id} FOR UPDATE`;
    const active = await tx.identityVerificationAttempt.findFirst({
      where: { publicAccountId: account.id, status: { in: [...ACTIVE_STATUSES] } },
      orderBy: { createdAt: "desc" }
    });
    if (active && Date.now() - active.createdAt.getTime() < 24 * 60 * 60_000) {
      throw new AppError("An identity verification is already in progress", 409, "IDENTITY_VERIFICATION_IN_PROGRESS");
    }
    if (active) {
      await tx.identityVerificationAttempt.update({ where: { id: active.id }, data: { status: "FAILED", failureCode: "SESSION_EXPIRED", completedAt: new Date() } });
    }
    return tx.identityVerificationAttempt.create({
      data: {
        publicAccountId: account.id,
        provider: "DOJAH",
        providerMode: env.DOJAH_MODE,
        consentedAt: new Date(),
        consentVersion: CONSENT_VERSION
      }
    });
  });

  try {
    const result = await dojahRequest("/api/v1/kyc/verification/initiate", {
      method: "POST",
      body: JSON.stringify({
        type: "nin_with_selfie",
        reference_id: reserved.id,
        metadata: { customer_id: account.id }
      })
    });
    const entity = result.entity;
    if (typeof entity?.ucode !== "string" || typeof entity.reference_id !== "string") {
      throw new AppError("Identity verification provider returned an invalid session", 502, "IDENTITY_PROVIDER_INVALID_RESPONSE");
    }
    await prisma.identityVerificationAttempt.update({
      where: { id: reserved.id },
      data: { providerReferenceId: entity.reference_id, providerUcode: entity.ucode, status: "PENDING" }
    });
    return {
      attemptId: reserved.id,
      status: "PENDING" as const,
      hostedUrl: `https://identity.dojah.io/verify/${encodeURIComponent(entity.ucode)}`
    };
  } catch (error) {
    await prisma.identityVerificationAttempt.update({
      where: { id: reserved.id },
      data: { status: "FAILED", failureCode: error instanceof AppError ? error.code : "PROVIDER_ERROR", completedAt: new Date() }
    }).catch(() => undefined);
    throw error;
  }
}

export async function refreshDojahNinVerification(input: { publicAccountId: string }) {
  const attempt = await prisma.identityVerificationAttempt.findFirst({
    where: { publicAccountId: input.publicAccountId },
    orderBy: { createdAt: "desc" }
  });
  if (!attempt) return { attempt: null };

  let status = attempt.status;
  if (status === "PENDING" && attempt.providerReferenceId) {
    const result = await dojahRequest(`/api/v1/kyc/verification?reference_id=${encodeURIComponent(attempt.providerReferenceId)}`, { method: "GET" });
    if (attempt.providerMode === "production" && result.reference_id !== attempt.providerReferenceId) {
      throw new AppError("Dojah verification reference did not match the active session", 502, "IDENTITY_PROVIDER_INVALID_RESPONSE");
    }
    status = classifyDojahNinResult(result, attempt.providerMode);
    if (status !== attempt.status) {
      await applyAttemptStatus(attempt.id, status);
    }
  }
  return {
    attempt: {
      id: attempt.id,
      providerMode: attempt.providerMode,
      status,
      createdAt: attempt.createdAt,
      completedAt: status === attempt.status ? attempt.completedAt : new Date(),
      hostedUrl: status === "PENDING" && attempt.providerUcode
        ? `https://identity.dojah.io/verify/${encodeURIComponent(attempt.providerUcode)}`
        : null
    }
  };
}

export async function processDojahWebhook(input: { referenceId: string; providerStatus: unknown }) {
  const attempt = await prisma.identityVerificationAttempt.findFirst({
    where: {
      providerMode: env.DOJAH_MODE,
      provider: "DOJAH",
      OR: [{ id: input.referenceId }, { providerReferenceId: input.referenceId }]
    },
    select: { id: true, status: true, providerMode: true, providerReferenceId: true }
  });
  if (!attempt) return;
  if (attempt.providerMode === "production") {
    if (!attempt.providerReferenceId) return;
    const result = await dojahRequest(`/api/v1/kyc/verification?reference_id=${encodeURIComponent(attempt.providerReferenceId)}`, { method: "GET" });
    if (result.reference_id !== attempt.providerReferenceId) {
      throw new AppError("Dojah verification reference did not match the active session", 502, "IDENTITY_PROVIDER_INVALID_RESPONSE");
    }
    await applyAttemptStatus(attempt.id, classifyDojahNinResult(result, attempt.providerMode));
    return;
  }
  await applyAttemptStatus(attempt.id, attemptStatus(input.providerStatus, attempt.providerMode));
}

export async function listDojahVerificationAttemptsForAdmin() {
  const attempts = await prisma.identityVerificationAttempt.findMany({
    where: { provider: "DOJAH" },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      providerMode: true,
      status: true,
      consentedAt: true,
      createdAt: true,
      completedAt: true,
      failureCode: true,
      publicAccount: {
        select: {
          firstName: true,
          lastName: true,
          organizationName: true,
          email: true
        }
      }
    }
  });

  return {
    items: attempts.map((attempt) => ({
      id: attempt.id,
      providerMode: attempt.providerMode,
      status: attempt.status,
      consentedAt: attempt.consentedAt,
      createdAt: attempt.createdAt,
      completedAt: attempt.completedAt,
      failureCode: attempt.failureCode,
      renterName: attempt.publicAccount.organizationName || `${attempt.publicAccount.firstName} ${attempt.publicAccount.lastName}`,
      renterEmail: attempt.publicAccount.email
    }))
  };
}
