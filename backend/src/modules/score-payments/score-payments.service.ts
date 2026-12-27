import { recordNotifiableActivity, notifyScorePayment } from "../notifications/stakeholder-events.service";
import type { Prisma, RentScorePaymentProvider, RentScorePaymentStatus } from "@prisma/client";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { prisma } from "../../prisma/client";
import { AppError } from "../../common/errors/AppError";
import { logger } from "../../common/logger/logger";
import { env } from "../../config/env";
import { getWorkspaceQueueItem } from "../workspace/workspace.service";

type DbClient = Prisma.TransactionClient | typeof prisma;

type GatewayVerification = {
  success: boolean;
  pending: boolean;
  paidAt: Date;
  gatewayReference: string;
  metadata: Prisma.JsonObject;
};

function timingSafeStringEqual(received: string | undefined, expected: string) {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validatePaymentWebhookSignature(input: {
  provider: RentScorePaymentProvider;
  rawBody: Buffer;
  headers: Record<string, string | undefined>;
}) {
  if (input.provider === "PAYSTACK") {
    const modern = input.headers["paystack-signature"];
    if (env.PAYSTACK_WEBHOOK_SECRET && modern) {
      let timestamp: number | null = null;
      const candidates: string[] = [];
      for (const item of modern.split(",")) {
        const separator = item.indexOf("=");
        if (separator < 0) continue;
        const key = item.slice(0, separator).trim();
        const value = item.slice(separator + 1).trim();
        if (key === "t" && /^\d+$/.test(value) && timestamp === null) timestamp = Number(value);
        if (key === "v1") {
          const colon = value.indexOf(":");
          const hex = colon < 0 ? value : value.slice(colon + 1);
          if (/^[a-f\d]{128}$/i.test(hex)) candidates.push(hex);
        }
      }
      if (timestamp !== null && Math.abs(Math.floor(Date.now() / 1000) - timestamp) <= 300 && candidates.length) {
        const expected = createHmac("sha512", env.PAYSTACK_WEBHOOK_SECRET).update(`${timestamp}.`).update(input.rawBody).digest("hex");
        if (candidates.some((candidate) => timingSafeStringEqual(candidate, expected))) return true;
      }
    }
    const legacy = input.headers["x-paystack-signature"];
    if (!legacy || !env.PAYSTACK_SECRET_KEY || !/^[a-f\d]{128}$/i.test(legacy)) return false;
    const expectedLegacy = createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(input.rawBody).digest("hex");
    return timingSafeStringEqual(legacy, expectedLegacy);
  }
  if (input.provider === "FLUTTERWAVE") {
    return Boolean(env.FLUTTERWAVE_WEBHOOK_SECRET_HASH) && timingSafeStringEqual(input.headers["verif-hash"], env.FLUTTERWAVE_WEBHOOK_SECRET_HASH);
  }
  if (input.provider === "MONNIFY") {
    if (env.MONNIFY_MODE !== "production" || !env.MONNIFY_SECRET_KEY) return false;
    const signature = input.headers["monnify-signature"];
    if (!signature || !/^[a-f\d]{128}$/i.test(signature)) return false;
    const expectedHmac = createHmac("sha512", env.MONNIFY_SECRET_KEY).update(input.rawBody).digest("hex");
    const expectedHash = createHash("sha512").update(env.MONNIFY_SECRET_KEY).update(input.rawBody).digest("hex");
    return timingSafeStringEqual(signature, expectedHmac) || timingSafeStringEqual(signature, expectedHash);
  }
  return false;
}

export function getAvailableRentScorePaymentProviders(): RentScorePaymentProvider[] {
  const providers: RentScorePaymentProvider[] = [];

  if (env.PAYSTACK_ENABLED && env.PAYSTACK_SECRET_KEY) {
    providers.push("PAYSTACK");
  }

  if (env.FLUTTERWAVE_ENABLED && env.FLUTTERWAVE_SECRET_KEY) {
    providers.push("FLUTTERWAVE");
  }

  if (env.MONNIFY_ENABLED && env.MONNIFY_API_KEY && env.MONNIFY_SECRET_KEY && env.MONNIFY_CONTRACT_CODE) {
    providers.push("MONNIFY");
  }

  const hasManualTransferConfig =
    Boolean(env.RENT_SCORE_MANUAL_BANK_NAME) &&
    Boolean(env.RENT_SCORE_MANUAL_ACCOUNT_NAME) &&
    Boolean(env.RENT_SCORE_MANUAL_ACCOUNT_NUMBER);

  if (env.RENT_SCORE_MANUAL_TRANSFER_ENABLED && (hasManualTransferConfig || process.env.NODE_ENV !== "production")) {
    providers.push("MANUAL_TRANSFER");
  }

  return providers;
}

function publicAccountDisplayName(account: {
  firstName?: string | null;
  lastName?: string | null;
  organizationName?: string | null;
}) {
  if (account.organizationName?.trim()) return account.organizationName.trim();
  return [account.firstName, account.lastName].filter(Boolean).join(" ") || "Unnamed account";
}

function normalizePath(path?: string) {
  if (!path?.trim()) return "/account/decisions";
  const value = path.trim();
  if (!value.startsWith("/")) {
    throw new AppError("Invalid callback path", 400, "VALIDATION_ERROR");
  }
  return value;
}

function buildCallbackUrl(path: string, reference: string) {
  const base = env.APP_WEB_BASE_URL.replace(/\/+$/, "");
  const separator = path.includes("?") ? "&" : "?";
  return `${base}${path}${separator}rentScorePaymentRef=${encodeURIComponent(reference)}`;
}

function makeReference(prefix: string) {
  return `${prefix}_${Date.now()}_${randomBytes(16).toString("hex")}`;
}

function ensureProviderEnabled(provider: RentScorePaymentProvider) {
  if (!getAvailableRentScorePaymentProviders().includes(provider)) {
    throw new AppError("This payment method is not currently available", 503, "PAYMENT_PROVIDER_DISABLED");
  }
}

async function gatewayFetch(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new AppError("Payment provider is temporarily unavailable", 503, "PAYMENT_GATEWAY_UNAVAILABLE");
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function safeVerificationMetadata(providerStatus: unknown, amount: unknown, currency: unknown) {
  return {
    verification: {
      status: typeof providerStatus === "string" ? providerStatus : null,
      amount: typeof amount === "number" ? amount : Number(amount) || null,
      currency: typeof currency === "string" ? currency : null
    }
  } as Prisma.JsonObject;
}

async function readJson(response: Response) {
  const raw = await response.text();
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return raw;
  }
}

async function getAccessibleProposedRenter(publicAccountId: string, proposedRenterId: string, tx: DbClient = prisma) {
  const proposedRenter = await tx.proposedRenter.findFirst({
    where: {
      id: proposedRenterId,
      property: {
        members: {
          some: {
            publicAccountId
          }
        }
      }
    },
    select: {
      id: true,
      propertyId: true,
      requestedByAccountId: true,
      firstName: true,
      lastName: true,
      organizationName: true,
      email: true,
      status: true,
      property: true,
      requestedBy: true
    }
  });

  if (!proposedRenter) {
    throw new AppError("Proposed renter not found", 404, "PROPOSED_RENTER_NOT_FOUND");
  }

  return proposedRenter;
}

async function getRequester(publicAccountId: string, tx: DbClient = prisma) {
  const account = await tx.publicAccount.findUnique({
    where: { id: publicAccountId }
  });

  if (!account || account.status !== "ACTIVE") {
    throw new AppError("Workspace account not found", 404, "WORKSPACE_ACCOUNT_NOT_FOUND");
  }

  if (account.accountType !== "LANDLORD" && account.accountType !== "AGENT") {
    throw new AppError("Only landlord or agent accounts can request a rent score", 403, "FORBIDDEN");
  }

  return account;
}

async function getRenterBuyer(publicAccountId: string, tx: DbClient = prisma) {
  const account = await tx.publicAccount.findUnique({
    where: { id: publicAccountId }
  });

  if (!account || account.status !== "ACTIVE") {
    throw new AppError("Renter account not found", 404, "RENTER_NOT_FOUND");
  }

  if (account.accountType !== "RENTER") {
    throw new AppError("Only renter accounts can buy their own rent score", 403, "FORBIDDEN");
  }

  return account;
}

async function ensureScoreRequestCanStart(tx: DbClient, proposedRenterId: string) {
  await tx.$queryRaw`SELECT "id" FROM "ProposedRenter" WHERE "id" = ${proposedRenterId} FOR UPDATE`;
  const [existingScoreRequest, existingPayment] = await Promise.all([
    tx.scoreRequest.findFirst({
      where: { proposedRenterId },
      select: { id: true }
    }),
    tx.rentScorePayment.findFirst({
      where: {
        proposedRenterId,
        status: {
          in: ["PENDING", "PENDING_ACTION", "AWAITING_MANUAL_CONFIRMATION", "SUCCEEDED"]
        }
      },
      orderBy: { createdAt: "desc" }
    })
  ]);

  if (existingScoreRequest) {
    throw new AppError("Rent score has already been requested for this renter", 400, "VALIDATION_ERROR");
  }

  if (existingPayment?.status === "SUCCEEDED") {
    throw new AppError("A paid rent score request is already waiting to be processed", 400, "VALIDATION_ERROR");
  }

  if (existingPayment?.status === "PENDING" || existingPayment?.status === "PENDING_ACTION" || existingPayment?.status === "AWAITING_MANUAL_CONFIRMATION") {
    throw new AppError("A rent score payment is already in progress for this renter", 400, "VALIDATION_ERROR");
  }
}

async function createPaidScoreRequest(tx: DbClient, payment: {
  id: string;
  proposedRenterId: string;
  requestedByAccountId: string;
  notes?: string | null;
}) {
  const scoreRequest = await tx.scoreRequest.create({
    data: {
      proposedRenterId: payment.proposedRenterId,
      requestedByAccountId: payment.requestedByAccountId,
      notes: payment.notes || null,
      status: "REQUESTED"
    }
  });

  await recordNotifiableActivity(tx, {
    data: {
      proposedRenterId: payment.proposedRenterId,
      actorAccountId: payment.requestedByAccountId,
      activityType: "SCORE_REQUESTED",
      message: "Rent score review requested for this renter.",
      metadata: payment.notes ? ({ note: payment.notes } as Prisma.JsonObject) : undefined
    }
  });

  await tx.proposedRenter.update({
    where: { id: payment.proposedRenterId },
    data: { status: "SCORE_REQUESTED" },
    select: { id: true }
  });

  await tx.rentScorePayment.update({
    where: { id: payment.id },
    data: {
      scoreRequestId: scoreRequest.id,
      status: "SUCCEEDED",
      verifiedAt: new Date()
    }
  });
    await notifyScorePayment(payment.id, tx);

  return scoreRequest;
}

function getManualTransferInstructions(reference: string) {
  const hasConfiguredManualTransfer =
    Boolean(env.RENT_SCORE_MANUAL_BANK_NAME) &&
    Boolean(env.RENT_SCORE_MANUAL_ACCOUNT_NAME) &&
    Boolean(env.RENT_SCORE_MANUAL_ACCOUNT_NUMBER);

  if (!hasConfiguredManualTransfer) {
    if (process.env.NODE_ENV === "production") {
      throw new AppError("Manual transfer has not been configured yet", 503, "FEATURE_NOT_READY");
    }

    logger.warn(
      { event: "rent_score.manual_transfer.using_dev_defaults", reference },
      "Manual transfer config is missing. Using local development defaults."
    );

    return {
      bankName: "Demo Bank",
      accountName: "RentSure Demo Account",
      accountNumber: "0001234567",
      reference,
      instructions:
        "Local development mode: use this reference for testing only. Add RENT_SCORE_MANUAL_* env vars to replace these defaults."
    };
  }

  return {
    bankName: env.RENT_SCORE_MANUAL_BANK_NAME,
    accountName: env.RENT_SCORE_MANUAL_ACCOUNT_NAME,
    accountNumber: env.RENT_SCORE_MANUAL_ACCOUNT_NUMBER,
    reference,
    instructions:
      env.RENT_SCORE_MANUAL_INSTRUCTIONS ||
      "Use the transfer reference exactly as shown so the admin team can confirm your payment quickly."
  };
}

async function initializePaystackPayment(input: {
  email: string;
  amountNgn: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  if (!env.PAYSTACK_SECRET_KEY) {
    throw new AppError("Paystack is not configured yet", 503, "FEATURE_NOT_READY");
  }

  const response = await gatewayFetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`
    },
    body: JSON.stringify({
      email: input.email,
      amount: String(input.amountNgn * 100),
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata
    })
  });

  const payload = await readJson(response);
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  if (!response.ok || root?.status !== true || !data) {
    logger.error({ event: "paystack.initialize_failed", status: response.status }, "Paystack initialize failed");
    throw new AppError("Unable to start Paystack checkout right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  const authorizationUrl = data.authorization_url;
  const gatewayReference = data.reference;
  if (typeof authorizationUrl !== "string" || typeof gatewayReference !== "string" || gatewayReference !== input.reference) {
    throw new AppError("Paystack checkout did not return a payment link", 502, "PAYMENT_GATEWAY_ERROR");
  }

  return {
    checkoutUrl: authorizationUrl,
    gatewayReference
  };
}

async function verifyPaystackPayment(reference: string, expectedAmountNgn: number) {
  if (!env.PAYSTACK_SECRET_KEY) {
    throw new AppError("Paystack is not configured yet", 503, "FEATURE_NOT_READY");
  }

  const response = await gatewayFetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: {
      Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`
    }
  });

  const payload = await readJson(response);
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  if (!response.ok || root?.status !== true || !data) {
    logger.error({ event: "paystack.verify_failed", status: response.status }, "Paystack verify failed");
    throw new AppError("Unable to verify Paystack payment right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  const status = data.status;
  const providerReference = data.reference;
  const amount = Number(data.amount || 0);
  const currency = data.currency;
  const success = status === "success" && providerReference === reference && currency === "NGN" && amount === expectedAmountNgn * 100;

  return {
    success,
    pending: status !== "success" && status !== "failed" && status !== "abandoned",
    paidAt: typeof data.paid_at === "string" ? new Date(data.paid_at) : new Date(),
    gatewayReference: typeof providerReference === "string" ? providerReference : reference,
    metadata: safeVerificationMetadata(status, amount, typeof currency === "string" ? currency : null)
  };
}

async function initializeFlutterwavePayment(input: {
  email: string;
  name: string;
  phone: string;
  amountNgn: number;
  reference: string;
  callbackUrl: string;
}) {
  if (!env.FLUTTERWAVE_SECRET_KEY) {
    throw new AppError("Flutterwave is not configured yet", 503, "FEATURE_NOT_READY");
  }

  const response = await gatewayFetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}`
    },
    body: JSON.stringify({
      tx_ref: input.reference,
      amount: input.amountNgn,
      currency: "NGN",
      redirect_url: input.callbackUrl,
      customer: {
        email: input.email,
        name: input.name,
        phonenumber: input.phone
      },
      customizations: {
        title: "RentSure rent score request",
        description: "Payment for renter rent score review"
      }
    })
  });

  const payload = await readJson(response);
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  if (!response.ok || root?.status !== "success" || !data) {
    logger.error({ event: "flutterwave.initialize_failed", status: response.status }, "Flutterwave initialize failed");
    throw new AppError("Unable to start Flutterwave checkout right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  const link = data.link;
  if (typeof link !== "string") {
    throw new AppError("Flutterwave checkout did not return a payment link", 502, "PAYMENT_GATEWAY_ERROR");
  }

  return {
    checkoutUrl: link,
    gatewayReference: input.reference
  };
}

async function verifyFlutterwavePayment(reference: string, expectedAmountNgn: number) {
  if (!env.FLUTTERWAVE_SECRET_KEY) {
    throw new AppError("Flutterwave is not configured yet", 503, "FEATURE_NOT_READY");
  }

  const search = new URLSearchParams({ tx_ref: reference });
  const response = await gatewayFetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?${search.toString()}`, {
    headers: {
      Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}`
    }
  });

  const payload = await readJson(response);
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  if (!response.ok || root?.status !== "success" || !data) {
    logger.error({ event: "flutterwave.verify_failed", status: response.status }, "Flutterwave verify failed");
    throw new AppError("Unable to verify Flutterwave payment right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  const status = data.status;
  const providerReference = data.tx_ref;
  const amount = Number(data.amount || 0);
  const currency = data.currency;
  const success =
    status === "successful" &&
    providerReference === reference &&
    currency === "NGN" &&
    amount >= expectedAmountNgn;

  return {
    success,
    pending: status !== "successful" && status !== "failed" && status !== "cancelled",
    paidAt: typeof data.created_at === "string" ? new Date(data.created_at) : new Date(),
    gatewayReference: typeof providerReference === "string" ? providerReference : reference,
    metadata: safeVerificationMetadata(status, amount, typeof currency === "string" ? currency : null)
  };
}

let monnifyTokenCache: { accessToken: string; expiresAt: number } | null = null;

function monnifyBaseUrl() {
  return env.MONNIFY_MODE === "production" ? "https://api.monnify.com" : "https://sandbox.monnify.com";
}

async function monnifyAccessToken() {
  if (!env.MONNIFY_API_KEY || !env.MONNIFY_SECRET_KEY) {
    throw new AppError("Monnify is not configured yet", 503, "FEATURE_NOT_READY");
  }
  if (monnifyTokenCache && monnifyTokenCache.expiresAt > Date.now()) return monnifyTokenCache.accessToken;

  const credentials = Buffer.from(`${env.MONNIFY_API_KEY}:${env.MONNIFY_SECRET_KEY}`).toString("base64");
  const response = await gatewayFetch(`${monnifyBaseUrl()}/api/v1/auth/login`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}` }
  });
  const payload = asRecord(await readJson(response));
  const data = asRecord(payload?.responseBody) ?? asRecord(payload?.data);
  const accessToken = data?.accessToken;
  if (!response.ok || payload?.requestSuccessful !== true || typeof accessToken !== "string") {
    logger.error({ event: "monnify.authenticate_failed", status: response.status }, "Monnify authentication failed");
    throw new AppError("Unable to authenticate with Monnify right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  monnifyTokenCache = { accessToken, expiresAt: Date.now() + 55 * 60_000 };
  return accessToken;
}

async function initializeMonnifyPayment(input: {
  email: string;
  amountNgn: number;
  reference: string;
  callbackUrl: string;
}) {
  if (!env.MONNIFY_ENABLED || !env.MONNIFY_CONTRACT_CODE) {
    throw new AppError("Monnify is not configured yet", 503, "FEATURE_NOT_READY");
  }
  const accessToken = await monnifyAccessToken();
  const response = await gatewayFetch(`${monnifyBaseUrl()}/api/v1/merchant/transactions/init-transaction`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amountNgn,
      customerEmail: input.email,
      paymentReference: input.reference,
      paymentDescription: "RentSure rent score payment",
      currencyCode: "NGN",
      contractCode: env.MONNIFY_CONTRACT_CODE,
      redirectUrl: input.callbackUrl,
      paymentMethods: ["CARD", "ACCOUNT_TRANSFER", "USSD"]
    })
  });
  const payload = asRecord(await readJson(response));
  const data = asRecord(payload?.responseBody) ?? asRecord(payload?.data);
  const checkoutUrl = data?.checkoutUrl;
  const paymentReference = data?.paymentReference;
  const transactionReference = data?.transactionReference;
  if (!response.ok || payload?.requestSuccessful !== true || typeof checkoutUrl !== "string" || paymentReference !== input.reference || typeof transactionReference !== "string") {
    logger.error({ event: "monnify.initialize_failed", status: response.status }, "Monnify initialize failed");
    throw new AppError("Unable to start Monnify checkout right now", 502, "PAYMENT_GATEWAY_ERROR");
  }
  return { checkoutUrl, gatewayReference: transactionReference };
}

async function verifyMonnifyPayment(reference: string, expectedAmountNgn: number) {
  if (!env.MONNIFY_ENABLED) {
    throw new AppError("Monnify is not configured yet", 503, "FEATURE_NOT_READY");
  }
  const accessToken = await monnifyAccessToken();
  const query = new URLSearchParams({ paymentReference: reference });
  const response = await gatewayFetch(`${monnifyBaseUrl()}/api/v2/merchant/transactions/query?${query.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  const payload = asRecord(await readJson(response));
  const data = asRecord(payload?.responseBody) ?? asRecord(payload?.data);
  if (!response.ok || payload?.requestSuccessful !== true || !data) {
    logger.error({ event: "monnify.verify_failed", status: response.status }, "Monnify verify failed");
    throw new AppError("Unable to verify Monnify payment right now", 502, "PAYMENT_GATEWAY_ERROR");
  }

  const status = data.paymentStatus;
  const paymentReference = data.paymentReference;
  const amount = Number(data.amountPaid || 0);
  const currency = data.currencyCode ?? data.currency;
  const success = status === "PAID" && paymentReference === reference && currency === "NGN" && amount >= expectedAmountNgn;
  return {
    success,
    pending: status !== "PAID" && status !== "FAILED" && status !== "EXPIRED",
    paidAt: typeof data.paidOn === "string" ? new Date(data.paidOn) : new Date(),
    gatewayReference: typeof data.transactionReference === "string" ? data.transactionReference : reference,
    metadata: safeVerificationMetadata(status, amount, typeof currency === "string" ? currency : null)
  };
}

export async function createRentScorePaymentSession(input: {
  publicAccountId: string;
  proposedRenterId: string;
  provider: RentScorePaymentProvider;
  notes?: string;
  callbackPath?: string;
}) {
  ensureProviderEnabled(input.provider);
  const callbackPath = normalizePath(input.callbackPath);
  const draft = await prisma.$transaction(async (tx) => {
    const [requester, proposedRenter] = await Promise.all([
      getRequester(input.publicAccountId, tx),
      getAccessibleProposedRenter(input.publicAccountId, input.proposedRenterId, tx)
    ]);

    await ensureScoreRequestCanStart(tx, proposedRenter.id);

    const reference = makeReference("rentscore");
    const callbackUrl = buildCallbackUrl(callbackPath, reference);
    const payment = await tx.rentScorePayment.create({
      data: {
        proposedRenterId: proposedRenter.id,
        requestedByAccountId: input.publicAccountId,
        provider: input.provider,
        amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
        reference,
        callbackUrl,
        notes: input.notes?.trim() || null,
        status: "PENDING"
      }
    });
    return {
      paymentId: payment.id,
      reference,
      callbackUrl,
      requesterEmail: requester.email,
      requesterPhone: requester.phone,
      requesterName: publicAccountDisplayName(requester),
      proposedRenterName: publicAccountDisplayName(proposedRenter),
      proposedRenterId: proposedRenter.id
    };
  });

  if (input.provider === "MANUAL_TRANSFER") {
    const instructions = getManualTransferInstructions(draft.reference);
    await prisma.$transaction(async (tx) => {
      await tx.rentScorePayment.update({
        where: { id: draft.paymentId },
        data: {
          status: "AWAITING_MANUAL_CONFIRMATION",
          manualTransferReference: draft.reference,
          metadata: instructions as Prisma.JsonObject
        }
      });
      await notifyScorePayment(draft.paymentId, tx);
    });

    return {
      paymentId: draft.paymentId,
      provider: input.provider,
      status: "AWAITING_MANUAL_CONFIRMATION" as RentScorePaymentStatus,
      amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
      currency: "NGN",
      reference: draft.reference,
      checkoutUrl: null,
      manualTransfer: instructions
    };
  }

  try {
    const initialized =
      input.provider === "PAYSTACK"
        ? initializePaystackPayment({
            email: draft.requesterEmail,
            amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl,
            metadata: {
              purpose: "RENT_SCORE_REQUEST",
              proposedRenterId: draft.proposedRenterId,
              requestedByAccountId: input.publicAccountId
            }
          })
        : input.provider === "FLUTTERWAVE"
        ? initializeFlutterwavePayment({
            email: draft.requesterEmail,
            name: draft.proposedRenterName || draft.requesterEmail,
            phone: draft.requesterPhone,
            amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl
          })
        : initializeMonnifyPayment({
            email: draft.requesterEmail,
            amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl
          });
    const session = await initialized;
    await prisma.$transaction(async (tx) => {
      await tx.rentScorePayment.update({
        where: { id: draft.paymentId },
        data: {
          status: "PENDING_ACTION",
          checkoutUrl: session.checkoutUrl,
          gatewayReference: session.gatewayReference
        }
      });
      await notifyScorePayment(draft.paymentId, tx);
    });
    return {
      paymentId: draft.paymentId,
      provider: input.provider,
      status: "PENDING_ACTION" as RentScorePaymentStatus,
      amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN,
      currency: "NGN",
      reference: draft.reference,
      checkoutUrl: session.checkoutUrl,
      manualTransfer: null
    };
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      const result = await tx.rentScorePayment.updateMany({
        where: { id: draft.paymentId, status: "PENDING" },
        data: { status: "FAILED" }
      });
      if (result.count) await notifyScorePayment(draft.paymentId, tx);
    });
    throw error;
  }
}

async function createRenterPaymentSession(input: {
  publicAccountId: string;
  provider: RentScorePaymentProvider;
  callbackPath?: string;
  purpose: "SELF_SERVICE_RENT_SCORE" | "PROFILE_ACTIVATION";
  amountNgn: number;
}) {
  ensureProviderEnabled(input.provider);
  const callbackPath = normalizePath(input.callbackPath || (input.purpose === "PROFILE_ACTIVATION" ? "/account/renter/profile" : "/account/renter/buy-score"));
  const draft = await prisma.$transaction(async (tx) => {
    const renter = await getRenterBuyer(input.publicAccountId, tx);
    await tx.$queryRaw`SELECT "id" FROM "PublicAccount" WHERE "id" = ${input.publicAccountId} FOR UPDATE`;
    if (input.purpose === "PROFILE_ACTIVATION") {
      if (renter.ninVerifiedAt || (renter.identityVerificationType === "NIN" && renter.identityReviewStatus === "APPROVED")) {
        throw new AppError("Your NIN is already verified and your profile is active", 409, "PROFILE_ALREADY_ACTIVE");
      }
      const previousPayment = await tx.rentScorePayment.findFirst({
        where: {
          requestedByAccountId: input.publicAccountId,
          proposedRenterId: null,
          status: "SUCCEEDED",
          metadata: { path: ["purpose"], equals: "PROFILE_ACTIVATION" }
        },
        select: { id: true }
      });
      if (previousPayment) {
        throw new AppError("Your profile activation payment is already confirmed. Continue identity verification.", 409, "PROFILE_ACTIVATION_ALREADY_PAID");
      }
    }
    const existingPayment = await tx.rentScorePayment.findFirst({
      where: {
        requestedByAccountId: input.publicAccountId,
        proposedRenterId: null,
        status: {
          in: ["PENDING", "PENDING_ACTION", "AWAITING_MANUAL_CONFIRMATION"]
        }
      },
      orderBy: { createdAt: "desc" }
    });

    if (existingPayment) {
      throw new AppError("A rent score payment is already in progress", 400, "VALIDATION_ERROR");
    }

    const reference = makeReference("selfscore");
    const callbackUrl = buildCallbackUrl(callbackPath, reference);
    const payment = await tx.rentScorePayment.create({
      data: {
        proposedRenterId: null,
        requestedByAccountId: input.publicAccountId,
        provider: input.provider,
        amountNgn: input.amountNgn,
        reference,
        callbackUrl,
        status: "PENDING",
        metadata: {
          purpose: input.purpose
        } as Prisma.JsonObject
      }
    });
    return {
      paymentId: payment.id,
      reference,
      callbackUrl,
      email: renter.email,
      name: publicAccountDisplayName(renter),
      phone: renter.phone
    };
  });

  if (input.provider === "MANUAL_TRANSFER") {
    const instructions = getManualTransferInstructions(draft.reference);
    await prisma.$transaction(async (tx) => {
      await tx.rentScorePayment.update({
        where: { id: draft.paymentId },
        data: {
          status: "AWAITING_MANUAL_CONFIRMATION",
          manualTransferReference: draft.reference,
          metadata: { purpose: input.purpose, ...instructions } as Prisma.JsonObject
        }
      });
      await notifyScorePayment(draft.paymentId, tx);
    });
    return {
      paymentId: draft.paymentId,
      provider: input.provider,
      status: "AWAITING_MANUAL_CONFIRMATION" as RentScorePaymentStatus,
      amountNgn: input.amountNgn,
      currency: "NGN",
      reference: draft.reference,
      checkoutUrl: null,
      manualTransfer: instructions
    };
  }

  try {
    const initialized =
      input.provider === "PAYSTACK"
        ? initializePaystackPayment({
            email: draft.email,
            amountNgn: input.amountNgn,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl,
            metadata: {
              purpose: input.purpose,
              publicAccountId: input.publicAccountId
            }
          })
        : input.provider === "FLUTTERWAVE"
        ? initializeFlutterwavePayment({
            email: draft.email,
            name: draft.name || draft.email,
            phone: draft.phone,
            amountNgn: input.amountNgn,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl
          })
        : initializeMonnifyPayment({
            email: draft.email,
            amountNgn: input.amountNgn,
            reference: draft.reference,
            callbackUrl: draft.callbackUrl
          });
    const session = await initialized;
    await prisma.$transaction(async (tx) => {
      await tx.rentScorePayment.update({
        where: { id: draft.paymentId },
        data: {
          status: "PENDING_ACTION",
          checkoutUrl: session.checkoutUrl,
          gatewayReference: session.gatewayReference
        }
      });
      await notifyScorePayment(draft.paymentId, tx);
    });
    return {
      paymentId: draft.paymentId,
      provider: input.provider,
      status: "PENDING_ACTION" as RentScorePaymentStatus,
      amountNgn: input.amountNgn,
      currency: "NGN",
      reference: draft.reference,
      checkoutUrl: session.checkoutUrl,
      manualTransfer: null
    };
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      const result = await tx.rentScorePayment.updateMany({
        where: { id: draft.paymentId, status: "PENDING" },
        data: { status: "FAILED" }
      });
      if (result.count) await notifyScorePayment(draft.paymentId, tx);
    });
    throw error;
  }
}

export function createRenterRentScorePaymentSession(input: {
  publicAccountId: string;
  provider: RentScorePaymentProvider;
  callbackPath?: string;
}) {
  return createRenterPaymentSession({ ...input, purpose: "SELF_SERVICE_RENT_SCORE", amountNgn: env.RENT_SCORE_REQUEST_AMOUNT_NGN });
}

export function createRenterProfileActivationPaymentSession(input: {
  publicAccountId: string;
  provider: RentScorePaymentProvider;
  callbackPath?: string;
}) {
  return createRenterPaymentSession({ ...input, purpose: "PROFILE_ACTIVATION", amountNgn: env.RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN });
}

export async function getRenterProfileActivationStatus(publicAccountId: string) {
  const [payments, account] = await Promise.all([prisma.rentScorePayment.findMany({
    where: { requestedByAccountId: publicAccountId, proposedRenterId: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: { id: true, status: true, amountNgn: true, paidAt: true, verifiedAt: true, createdAt: true, metadata: true }
  }), prisma.publicAccount.findUnique({ where: { id: publicAccountId }, select: { ninVerifiedAt: true, identityVerificationType: true, identityReviewStatus: true } })]);
  const activationPayments = payments.filter((payment) => asRecord(payment.metadata)?.purpose === "PROFILE_ACTIVATION");
  const paid = activationPayments.find((payment) => payment.status === "SUCCEEDED");
  const pending = activationPayments.find((payment) => ["PENDING", "PENDING_ACTION", "AWAITING_MANUAL_CONFIRMATION"].includes(payment.status));
  const latest = activationPayments[0];
  return {
    status: paid || account?.ninVerifiedAt || (account?.identityVerificationType === "NIN" && account.identityReviewStatus === "APPROVED") ? "PAID" as const : pending ? "PENDING_PAYMENT" as const : latest?.status === "FAILED" ? "PAYMENT_FAILED" as const : "NOT_PAID" as const,
    paymentId: paid?.id ?? pending?.id ?? latest?.id ?? null,
    amountNgn: env.RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN,
    paidAt: paid?.paidAt ?? paid?.verifiedAt ?? null,
    paymentStatus: paid?.status ?? pending?.status ?? latest?.status ?? null
  };
}

export async function verifyRentScorePayment(input: {
  publicAccountId: string;
  reference: string;
}) {
  const payment = await prisma.rentScorePayment.findFirst({
    where: {
      reference: input.reference,
      proposedRenter: {
        property: {
          members: {
            some: {
              publicAccountId: input.publicAccountId
            }
          }
        }
      }
    }
  });

  if (!payment) {
    throw new AppError("Rent score payment not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
  }

  if (!payment.proposedRenterId) {
    throw new AppError("This payment is not linked to a landlord rent score request", 400, "VALIDATION_ERROR");
  }
  const proposedRenterId = payment.proposedRenterId;

  if (payment.status === "SUCCEEDED" && payment.scoreRequestId) {
    return getWorkspaceQueueItem(input.publicAccountId, proposedRenterId);
  }

  if (payment.provider === "MANUAL_TRANSFER") {
    throw new AppError("Manual transfer is awaiting admin confirmation", 400, "VALIDATION_ERROR");
  }

  const verification =
    payment.provider === "PAYSTACK"
      ? await verifyPaystackPayment(payment.reference, payment.amountNgn)
      : payment.provider === "FLUTTERWAVE"
      ? await verifyFlutterwavePayment(payment.reference, payment.amountNgn)
      : await verifyMonnifyPayment(payment.reference, payment.amountNgn);

  if (!verification.success) {
    if (verification.pending) throw new AppError("Payment is still processing", 409, "PAYMENT_PENDING");
    await finalizeWorkspaceGatewayPayment(payment.id, verification);
    throw new AppError("Payment was not completed successfully", 400, "PAYMENT_NOT_COMPLETED");
  }

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RentScorePayment" WHERE "id" = ${payment.id} FOR UPDATE`;
    const refreshedPayment = await tx.rentScorePayment.findUniqueOrThrow({
      where: { id: payment.id }
    });

    if (refreshedPayment.status !== "SUCCEEDED" || !refreshedPayment.scoreRequestId) {
      await tx.rentScorePayment.update({
        where: { id: payment.id },
        data: {
          status: "SUCCEEDED",
          paidAt: verification.paidAt,
          verifiedAt: new Date(),
          gatewayReference: verification.gatewayReference,
          metadata: verification.metadata
        }
      });
    await notifyScorePayment(payment.id, tx);

      await createPaidScoreRequest(tx, {
        id: payment.id,
        proposedRenterId,
        requestedByAccountId: payment.requestedByAccountId,
        notes: payment.notes
      });
    }
  });

  return getWorkspaceQueueItem(input.publicAccountId, proposedRenterId);
}

export async function verifyRenterRentScorePayment(input: {
  publicAccountId: string;
  reference: string;
}) {
  const payment = await prisma.rentScorePayment.findFirst({
    where: {
      reference: input.reference,
      requestedByAccountId: input.publicAccountId,
      proposedRenterId: null
    }
  });

  if (!payment) {
    throw new AppError("Rent score payment not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
  }

  if (payment.status === "SUCCEEDED") {
    return { success: true };
  }

  if (payment.provider === "MANUAL_TRANSFER") {
    throw new AppError("Manual transfer is awaiting admin confirmation", 400, "VALIDATION_ERROR");
  }

  const verification =
    payment.provider === "PAYSTACK"
      ? await verifyPaystackPayment(payment.reference, payment.amountNgn)
      : payment.provider === "FLUTTERWAVE"
      ? await verifyFlutterwavePayment(payment.reference, payment.amountNgn)
      : await verifyMonnifyPayment(payment.reference, payment.amountNgn);

  if (!verification.success) {
    if (verification.pending) throw new AppError("Payment is still processing", 409, "PAYMENT_PENDING");
    await finalizeRenterGatewayPayment(payment.id, verification);
    throw new AppError("Payment was not completed successfully", 400, "PAYMENT_NOT_COMPLETED");
  }

  await finalizeRenterGatewayPayment(payment.id, verification);

  return { success: true };
}

export async function processPaymentWebhook(provider: Extract<RentScorePaymentProvider, "PAYSTACK" | "FLUTTERWAVE" | "MONNIFY">, body: unknown) {
  const root = asRecord(body);
  const data = asRecord(root?.data) ?? asRecord(root?.eventData) ?? root;
  const reference = provider === "PAYSTACK"
    ? asRecord(data?.metadata)?.reference ?? data?.reference
    : provider === "FLUTTERWAVE"
    ? data?.tx_ref
    : data?.paymentReference ?? asRecord(data?.payment)?.paymentReference;
  if (typeof reference !== "string" || !reference) {
    throw new AppError("Payment webhook reference is missing", 400, "INVALID_PAYMENT_WEBHOOK");
  }
  const payment = await prisma.rentScorePayment.findUnique({ where: { reference } });
  if (!payment || payment.provider !== provider) {
    throw new AppError("Payment webhook reference was not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
  }
  if (payment.status === "SUCCEEDED" || payment.status === "CANCELLED" || payment.status === "FAILED") return;

  const verification = provider === "PAYSTACK"
    ? await verifyPaystackPayment(reference, payment.amountNgn)
    : provider === "FLUTTERWAVE"
    ? await verifyFlutterwavePayment(reference, payment.amountNgn)
    : await verifyMonnifyPayment(reference, payment.amountNgn);

  if (payment.proposedRenterId) {
    await finalizeWorkspaceGatewayPayment(payment.id, verification);
  } else {
    await finalizeRenterGatewayPayment(payment.id, verification);
  }
}

async function finalizeWorkspaceGatewayPayment(paymentId: string, verification: GatewayVerification) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RentScorePayment" WHERE "id" = ${paymentId} FOR UPDATE`;
    const payment = await tx.rentScorePayment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.status === "SUCCEEDED" || payment.status === "CANCELLED" || payment.status === "FAILED") return;
    if (verification.pending) return;
    if (!verification.success) {
      await tx.rentScorePayment.update({ where: { id: payment.id }, data: { status: "FAILED", gatewayReference: verification.gatewayReference, metadata: verification.metadata } });
      await notifyScorePayment(payment.id, tx);
      return;
    }
    await tx.rentScorePayment.update({ where: { id: payment.id }, data: { paidAt: verification.paidAt, gatewayReference: verification.gatewayReference, metadata: verification.metadata } });
    await createPaidScoreRequest(tx, { id: payment.id, proposedRenterId: payment.proposedRenterId!, requestedByAccountId: payment.requestedByAccountId, notes: payment.notes });
  });
}

async function finalizeRenterGatewayPayment(paymentId: string, verification: GatewayVerification) {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RentScorePayment" WHERE "id" = ${paymentId} FOR UPDATE`;
    const payment = await tx.rentScorePayment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.status === "SUCCEEDED" || payment.status === "CANCELLED" || payment.status === "FAILED") return;
    if (verification.pending) return;
    const existingMetadata = asRecord(payment.metadata) ?? {};
    const purpose = typeof existingMetadata.purpose === "string" ? existingMetadata.purpose : undefined;
    const metadata = { ...existingMetadata, ...verification.metadata, ...(purpose ? { purpose } : {}) } as Prisma.JsonObject;
    await tx.rentScorePayment.update({
      where: { id: payment.id },
      data: verification.success
        ? { status: "SUCCEEDED", paidAt: verification.paidAt, verifiedAt: new Date(), gatewayReference: verification.gatewayReference, metadata }
        : { status: "FAILED", gatewayReference: verification.gatewayReference, metadata }
    });
    await notifyScorePayment(payment.id, tx);
  });
}

export async function listManualRentScorePayments() {
  const items = await prisma.rentScorePayment.findMany({
    where: {
      provider: "MANUAL_TRANSFER",
      status: "AWAITING_MANUAL_CONFIRMATION"
    },
    include: {
      proposedRenter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          organizationName: true,
          email: true,
          property: true
        }
      },
      requestedBy: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    items: items.map((item) => ({
      id: item.id,
      reference: item.reference,
      amountNgn: item.amountNgn,
      currency: item.currency,
      createdAt: item.createdAt,
      notes: item.notes,
      requestedBy: {
        id: item.requestedBy.id,
        name: item.requestedBy.organizationName || `${item.requestedBy.firstName} ${item.requestedBy.lastName}`.trim(),
        email: item.requestedBy.email
      },
      renter: {
        id: item.proposedRenter?.id || item.requestedBy.id,
        name: item.proposedRenter
          ? item.proposedRenter.organizationName || `${item.proposedRenter.firstName} ${item.proposedRenter.lastName}`.trim()
          : item.requestedBy.organizationName || `${item.requestedBy.firstName} ${item.requestedBy.lastName}`.trim(),
        email: item.proposedRenter?.email || item.requestedBy.email
      },
      property: {
        id: item.proposedRenter?.property.id || item.id,
        name: item.proposedRenter?.property.name || "Self-service rent score purchase",
        address: item.proposedRenter?.property.address || "No property linked",
        city: item.proposedRenter?.property.city || "-",
        state: item.proposedRenter?.property.state || "-"
      }
    }))
  };
}

function paymentHistoryItem(payment: {
  id: string;
  provider: RentScorePaymentProvider;
  status: RentScorePaymentStatus;
  amountNgn: number;
  currency: string;
  reference: string;
  gatewayReference: string | null;
  paidAt: Date | null;
  verifiedAt: Date | null;
  confirmedAt: Date | null;
  reportApprovedAt: Date | null;
  createdAt: Date;
  metadata: Prisma.JsonValue | null;
  refundRequest?: {
    id: string;
    status: string;
    reason: string;
    providerReference: string | null;
    requestedAt: Date;
    refundedAt: Date | null;
  } | null;
  requestedBy: { id: string; accountType: string; firstName: string; lastName: string; organizationName: string | null; email: string };
  proposedRenter: { id: string; firstName: string; lastName: string; organizationName: string | null; email: string; property: { id: string; name: string; address: string; city: string; state: string } } | null;
}) {
  return {
    id: payment.id,
    provider: payment.provider,
    status: payment.status,
    amountNgn: payment.amountNgn,
    currency: payment.currency,
    reference: payment.reference,
    gatewayReference: payment.gatewayReference,
    paidAt: payment.paidAt,
    verifiedAt: payment.verifiedAt,
    confirmedAt: payment.confirmedAt,
    reportApprovedAt: payment.reportApprovedAt,
    createdAt: payment.createdAt,
    purpose: asRecord(payment.metadata)?.purpose === "PROFILE_ACTIVATION" ? "PROFILE_ACTIVATION" : "RENT_SCORE_REPORT",
    refundRequest: payment.refundRequest ? {
      id: payment.refundRequest.id,
      status: payment.refundRequest.status,
      reason: payment.refundRequest.reason,
      providerReference: payment.refundRequest.providerReference,
      requestedAt: payment.refundRequest.requestedAt,
      refundedAt: payment.refundRequest.refundedAt
    } : null,
    account: {
      id: payment.requestedBy.id,
      type: payment.requestedBy.accountType,
      name: payment.requestedBy.organizationName || `${payment.requestedBy.firstName} ${payment.requestedBy.lastName}`.trim(),
      email: payment.requestedBy.email
    },
    renter: payment.proposedRenter ? {
      id: payment.proposedRenter.id,
      name: payment.proposedRenter.organizationName || `${payment.proposedRenter.firstName} ${payment.proposedRenter.lastName}`.trim(),
      email: payment.proposedRenter.email
    } : null,
    property: payment.proposedRenter ? {
      id: payment.proposedRenter.property.id,
      name: payment.proposedRenter.property.name,
      address: payment.proposedRenter.property.address,
      city: payment.proposedRenter.property.city,
      state: payment.proposedRenter.property.state
    } : null,
    receiptAvailable: payment.status === "SUCCEEDED"
  };
}

const paymentHistoryInclude = {
  requestedBy: { select: { id: true, accountType: true, firstName: true, lastName: true, organizationName: true, email: true } },
  proposedRenter: { select: { id: true, firstName: true, lastName: true, organizationName: true, email: true, property: { select: { id: true, name: true, address: true, city: true, state: true } } } },
  refundRequest: { select: { id: true, status: true, reason: true, providerReference: true, requestedAt: true, refundedAt: true } }
} as const;

export async function listAccountRentScorePayments(publicAccountId: string) {
  const payments = await prisma.rentScorePayment.findMany({
    where: { requestedByAccountId: publicAccountId },
    include: paymentHistoryInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100
  });
  return { items: payments.map(paymentHistoryItem) };
}

export async function getAccountRentScorePaymentReceipt(publicAccountId: string, paymentId: string) {
  const payment = await prisma.rentScorePayment.findFirst({
    where: { id: paymentId, requestedByAccountId: publicAccountId, status: "SUCCEEDED" },
    include: paymentHistoryInclude
  });
  if (!payment) throw new AppError("Confirmed payment receipt not found", 404, "PAYMENT_RECEIPT_NOT_FOUND");
  return paymentHistoryItem(payment);
}

export async function requestAccountRentScoreRefund(input: { publicAccountId: string; paymentId: string; reason: string }) {
  const request = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RentScorePayment" WHERE "id" = ${input.paymentId} FOR UPDATE`;
    const payment = await tx.rentScorePayment.findFirst({
      where: { id: input.paymentId, requestedByAccountId: input.publicAccountId, status: "SUCCEEDED" },
      select: { id: true }
    });
    if (!payment) throw new AppError("Confirmed payment not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
    const existing = await tx.rentScoreRefundRequest.findUnique({ where: { paymentId: payment.id }, select: { id: true } });
    if (existing) throw new AppError("A refund request already exists for this payment", 409, "REFUND_REQUEST_EXISTS");
    return tx.rentScoreRefundRequest.create({
      data: { paymentId: payment.id, requestedByAccountId: input.publicAccountId, reason: input.reason.trim() },
      select: { id: true, status: true, reason: true, requestedAt: true }
    });
  });
  return { refundRequest: request };
}

export async function listAdminRentScoreRefundRequests() {
  const requests = await prisma.rentScoreRefundRequest.findMany({
    include: { payment: { include: paymentHistoryInclude }, requestedBy: { select: { id: true, accountType: true, firstName: true, lastName: true, organizationName: true, email: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 250
  });
  return { items: requests.map((item) => ({
    id: item.id,
    status: item.status,
    reason: item.reason,
    adminNote: item.adminNote,
    providerReference: item.providerReference,
    requestedAt: item.requestedAt,
    reviewedAt: item.reviewedAt,
    refundedAt: item.refundedAt,
    requestedBy: {
      id: item.requestedBy.id,
      type: item.requestedBy.accountType,
      name: item.requestedBy.organizationName || `${item.requestedBy.firstName} ${item.requestedBy.lastName}`.trim(),
      email: item.requestedBy.email
    },
    payment: paymentHistoryItem(item.payment)
  })) };
}

export async function updateAdminRentScoreRefundRequest(input: {
  adminUserId: string;
  refundRequestId: string;
  action: "PROCESSING" | "REFUNDED" | "FAILED" | "DECLINED";
  providerReference?: string;
  adminNote?: string;
}) {
  const providerReference = input.providerReference?.trim() || null;
  const adminNote = input.adminNote?.trim() || null;
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RentScoreRefundRequest" WHERE "id" = ${input.refundRequestId} FOR UPDATE`;
    const refund = await tx.rentScoreRefundRequest.findUnique({ where: { id: input.refundRequestId }, select: { id: true, status: true, providerReference: true } });
    if (!refund) throw new AppError("Refund request not found", 404, "REFUND_REQUEST_NOT_FOUND");

    if (input.action === "PROCESSING") {
      if (refund.status !== "REQUESTED" && refund.status !== "FAILED") throw new AppError("This refund request cannot be moved to processing", 409, "REFUND_STATE_CONFLICT");
      if (!providerReference) throw new AppError("Enter the refund reference returned by the payment provider", 400, "REFUND_REFERENCE_REQUIRED");
    } else if (input.action === "DECLINED") {
      if (refund.status !== "REQUESTED") throw new AppError("Only a new refund request can be declined", 409, "REFUND_STATE_CONFLICT");
      if (!adminNote) throw new AppError("Add a reason before declining this request", 400, "REFUND_REVIEW_NOTE_REQUIRED");
    } else {
      if (refund.status !== "PROCESSING" || !refund.providerReference) throw new AppError("The refund must be processing with a provider reference first", 409, "REFUND_STATE_CONFLICT");
      if (input.action === "FAILED" && !adminNote) throw new AppError("Add a reason before marking the refund failed", 400, "REFUND_REVIEW_NOTE_REQUIRED");
    }

    const updated = await tx.rentScoreRefundRequest.update({
      where: { id: refund.id },
      data: {
        status: input.action,
        providerReference: input.action === "PROCESSING" ? providerReference : undefined,
        adminNote: input.adminNote !== undefined ? adminNote : undefined,
        reviewedByUserId: input.adminUserId,
        reviewedAt: new Date(),
        refundedAt: input.action === "REFUNDED" ? new Date() : null
      },
      select: { id: true, status: true, providerReference: true, adminNote: true, reviewedAt: true, refundedAt: true }
    });
    return { refundRequest: updated };
  });
}

export async function listAdminRentScorePayments() {
  const payments = await prisma.rentScorePayment.findMany({
    include: paymentHistoryInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 250
  });
  return { items: payments.map(paymentHistoryItem) };
}

export async function confirmManualRentScorePayment(input: {
  adminUserId: string;
  paymentId: string;
}) {
  const payment = await prisma.rentScorePayment.findUnique({
    where: { id: input.paymentId }
  });

  if (!payment || payment.provider !== "MANUAL_TRANSFER") {
    throw new AppError("Manual rent score payment not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
  }

  if (payment.status !== "AWAITING_MANUAL_CONFIRMATION") {
    throw new AppError("This manual payment no longer needs confirmation", 400, "VALIDATION_ERROR");
  }

  await prisma.$transaction(async (tx) => {
    await tx.rentScorePayment.update({
      where: { id: payment.id },
      data: {
        status: "SUCCEEDED",
        paidAt: new Date(),
        verifiedAt: new Date(),
        confirmedAt: new Date(),
        confirmedByUserId: input.adminUserId
      }
    });
    await notifyScorePayment(payment.id, tx);

    if (payment.proposedRenterId) {
      await createPaidScoreRequest(tx, {
        id: payment.id,
        proposedRenterId: payment.proposedRenterId,
        requestedByAccountId: payment.requestedByAccountId,
        notes: payment.notes
      });
    }
  });

  return { success: true };
}

export async function listPendingRentScoreReportApprovals() {
  const items = await prisma.rentScorePayment.findMany({
    where: {
      status: "SUCCEEDED",
      reportApprovedAt: null
    },
    include: {
      proposedRenter: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          organizationName: true,
          email: true,
          property: true
        }
      },
      requestedBy: true,
      scoreRequest: true
    },
    orderBy: { createdAt: "desc" }
  });

  return {
    items: items.map((item) => ({
      id: item.id,
      reference: item.reference,
      amountNgn: item.amountNgn,
      currency: item.currency,
      provider: item.provider,
      createdAt: item.createdAt,
      paidAt: item.paidAt,
      verifiedAt: item.verifiedAt,
      notes: item.notes,
      reportType: item.proposedRenterId ? "LANDLORD_REQUEST" : "RENTER_SELF_SERVICE",
      requestedBy: {
        id: item.requestedBy.id,
        name: publicAccountDisplayName(item.requestedBy),
        email: item.requestedBy.email,
        accountType: item.requestedBy.accountType
      },
      renter: {
        id: item.proposedRenter?.id || item.requestedBy.id,
        name: item.proposedRenter ? publicAccountDisplayName(item.proposedRenter) : publicAccountDisplayName(item.requestedBy),
        email: item.proposedRenter?.email || item.requestedBy.email
      },
      property: item.proposedRenter?.property
        ? {
            id: item.proposedRenter.property.id,
            name: item.proposedRenter.property.name,
            address: item.proposedRenter.property.address,
            city: item.proposedRenter.property.city,
            state: item.proposedRenter.property.state
          }
        : null,
      scoreRequestId: item.scoreRequestId
    }))
  };
}

export async function approveRentScoreReport(input: {
  adminUserId: string;
  paymentId: string;
}) {
  const payment = await prisma.rentScorePayment.findUnique({
    where: { id: input.paymentId },
    include: {
      scoreRequest: true
    }
  });

  if (!payment) {
    throw new AppError("Rent score payment not found", 404, "RENT_SCORE_PAYMENT_NOT_FOUND");
  }

  if (payment.status !== "SUCCEEDED") {
    throw new AppError("This payment is not ready for report approval", 400, "VALIDATION_ERROR");
  }

  if (payment.reportApprovedAt) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.rentScorePayment.update({
      where: { id: payment.id },
      data: {
        reportApprovedAt: new Date(),
        reportApprovedByUserId: input.adminUserId
      }
    });
    await notifyScorePayment(payment.id, tx);

    if (payment.proposedRenterId && payment.scoreRequestId) {
      await tx.scoreRequest.update({
        where: { id: payment.scoreRequestId },
        data: {
          status: "REVIEWED",
          reviewedAt: new Date()
        }
      });

      await tx.proposedRenter.update({
        where: { id: payment.proposedRenterId },
        data: {
          status: "DECISION_READY"
        },
        select: { id: true }
      });

      await recordNotifiableActivity(tx, {
        data: {
          proposedRenterId: payment.proposedRenterId,
          actorAccountId: null,
          activityType: "SCORE_FORWARDED",
          message: "Admin approved this rent score report for landlord review.",
          metadata: {
            paymentId: payment.id,
            scoreRequestId: payment.scoreRequestId,
            adminUserId: input.adminUserId
          } as Prisma.JsonObject
        }
      });
    }
  });

  return { success: true };
}
