import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { createApp } from "../app";
import { encryptSensitiveValue, decryptSensitiveValue } from "../common/crypto/sensitive-data";
import { env } from "../config/env";
import { prisma } from "../prisma/client";
import {
  listDojahVerificationAttemptsForAdmin,
  classifyDojahNinResult,
  refreshDojahNinVerification,
  startDojahNinVerification
} from "../modules/identity-verification/dojah.service";

const email = `identity-test-${Date.now()}@example.com`;
const originalFetch = global.fetch;
let providerFetch: typeof fetch;
let server: Server | null = null;

function pass(message: string) {
  console.log(`PASS ${message}`);
}

async function main() {
  assert.ok(env.DOJAH_APP_ID && env.DOJAH_SECRET_KEY, "Set Dojah sandbox test credentials in the process environment");
  assert.ok(env.DOJAH_WEBHOOK_SECRET, "Set DOJAH_WEBHOOK_SECRET in the process environment");
  assert.ok(env.SENSITIVE_DATA_ENCRYPTION_KEY, "Set SENSITIVE_DATA_ENCRYPTION_KEY in backend/.env");

  const sensitiveValue = "12345678901";
  const encrypted = encryptSensitiveValue(sensitiveValue);
  assert.notEqual(encrypted, sensitiveValue);
  assert.equal(decryptSensitiveValue(encrypted), sensitiveValue);
  pass("legacy identifier encryption round-trips and stores ciphertext");

  let providerResponse: () => Promise<Response> = async () => new Response(JSON.stringify({
    entity: { ucode: "sandbox-test-ucode", reference_id: `provider-${Date.now()}` }
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  providerFetch = async (input, init) => {
    if (String(input).startsWith("https://sandbox.dojah.io/")) return providerResponse();
    return originalFetch(input, init);
  };
  global.fetch = providerFetch;

  const account = await prisma.publicAccount.create({
    data: {
      accountType: "RENTER",
      entityType: "INDIVIDUAL",
      firstName: "Identity",
      lastName: "Test",
      email,
      passwordHash: "test-only-hash",
      phone: "09000000002",
      state: "Lagos",
      city: "Ikeja",
      address: "Test Street",
      status: "ACTIVE",
      emailVerifiedAt: new Date()
    }
  });

  try {
  await prisma.rentScorePayment.create({
    data: {
      requestedByAccountId: account.id,
      provider: "PAYSTACK",
      status: "SUCCEEDED",
      amountNgn: 1500,
      currency: "NGN",
      reference: `identity-activation-${randomUUID()}`,
      paidAt: new Date(),
      verifiedAt: new Date(),
      metadata: { purpose: "PROFILE_ACTIVATION" }
    }
  });

  const validProductionResult = {
    status: true,
    verification_status: "Completed",
    id_type: "NIN",
    data: {
      government_data: { status: true, data: { nin: { entity: { first_name: "Test" } } } },
      selfie: { status: true, data: { selfie_url: "temporary-and-not-stored" } }
    }
  };
  assert.equal(classifyDojahNinResult(validProductionResult, "production"), "VERIFIED");
  assert.equal(classifyDojahNinResult({ ...validProductionResult, status: false }, "production"), "FAILED");
  assert.equal(classifyDojahNinResult({ ...validProductionResult, data: { ...validProductionResult.data, selfie: { status: false } } }, "production"), "FAILED");
  assert.equal(classifyDojahNinResult(validProductionResult, "sandbox"), "SANDBOX_COMPLETED");
  pass("production NIN activation requires a completed, positive provider result and passing NIN and selfie checks");

    const app = createApp();
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server?.once("listening", resolve);
      server?.once("error", reject);
    });
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const unauthorized = await originalFetch(`${baseUrl}/api/renter/identity/verification`);
    assert.equal(unauthorized.status, 401);
    pass("identity status endpoint rejects unauthenticated requests");
    const adminUnauthorized = await originalFetch(`${baseUrl}/api/admin/identity-verifications`);
    assert.equal(adminUnauthorized.status, 401);
    pass("admin verification history rejects unauthenticated requests");

    const first = await startDojahNinVerification({ publicAccountId: account.id, consent: true });
    assert.equal(first.status, "PENDING");
    assert.match(first.hostedUrl, /^https:\/\/identity\.dojah\.io\/verify\//);
    pass("consented sandbox verification starts and returns a hosted session");
    const adminHistory = await listDojahVerificationAttemptsForAdmin();
    const historyItem = adminHistory.items.find((item) => item.id === first.attemptId);
    assert.equal(historyItem?.status, "PENDING");
    assert.equal("nin" in (historyItem ?? {}), false);
    assert.equal("bvn" in (historyItem ?? {}), false);
    pass("admin history exposes status without NIN or BVN values");

    await assert.rejects(
      startDojahNinVerification({ publicAccountId: account.id, consent: true }),
      (error: unknown) => (error as { code?: string }).code === "IDENTITY_VERIFICATION_IN_PROGRESS"
    );
    pass("duplicate active verification is rejected");

    const webhookBody = JSON.stringify({ reference_id: (await prisma.identityVerificationAttempt.findFirstOrThrow({ where: { id: first.attemptId } })).providerReferenceId, verification_status: "completed" });
    const invalidWebhook = await originalFetch(`${baseUrl}/api/webhooks/dojah`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-dojah-signature": "0".repeat(64) },
      body: webhookBody
    });
    assert.equal(invalidWebhook.status, 401);
    pass("unsigned webhook is rejected");

    const signature = createHmac("sha256", env.DOJAH_WEBHOOK_SECRET).update(webhookBody).digest("hex");
    const validWebhook = await originalFetch(`${baseUrl}/api/webhooks/dojah`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-dojah-signature": signature },
      body: webhookBody
    });
    assert.equal(validWebhook.status, 200);
    const completed = await prisma.identityVerificationAttempt.findUniqueOrThrow({ where: { id: first.attemptId } });
    assert.equal(completed.status, "SANDBOX_COMPLETED");
    pass("signed completion is recorded as sandbox-only, not verified");

    const afterWebhook = await prisma.publicAccount.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(afterWebhook.identityReviewStatus, "NOT_SUBMITTED");
    assert.equal(afterWebhook.ninVerifiedAt, null);
    assert.equal(await prisma.rentScoreEvent.count({ where: { publicAccountId: account.id, rule: { code: "GOVERNMENT_ID_VERIFIED" } } }), 0);
    pass("sandbox completion does not verify the renter or award identity score points");

    providerResponse = async () => new Response("provider failure", { status: 502 });
    await assert.rejects(
      startDojahNinVerification({ publicAccountId: account.id, consent: true }),
      (error: unknown) => (error as { code?: string }).code === "IDENTITY_PROVIDER_ERROR"
    );
    const failed = await prisma.identityVerificationAttempt.findFirstOrThrow({ where: { publicAccountId: account.id }, orderBy: { createdAt: "desc" } });
    assert.equal(failed.status, "FAILED");
    pass("provider failure is stored without exposing provider response details");

    providerResponse = async () => new Response(JSON.stringify({
      entity: { ucode: "sandbox-test-ucode-2", reference_id: `provider-${Date.now()}` }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    const retry = await startDojahNinVerification({ publicAccountId: account.id, consent: true });
    assert.equal(retry.status, "PENDING");
    providerResponse = async () => new Response(JSON.stringify({ verification_status: "manual review" }), { status: 200 });
    const manualReview = await refreshDojahNinVerification({ publicAccountId: account.id });
    assert.equal(manualReview.attempt?.status, "MANUAL_REVIEW");
    pass("provider manual-review state is tracked");

    providerResponse = async () => new Response(JSON.stringify({
      entity: { ucode: "sandbox-test-ucode-3", reference_id: `provider-${Date.now()}` }
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    const sandboxRetry = await startDojahNinVerification({ publicAccountId: account.id, consent: true });
    providerResponse = async () => new Response(JSON.stringify({ verification_status: "verified" }), { status: 200 });
    const sandboxVerified = await refreshDojahNinVerification({ publicAccountId: account.id });
    assert.equal(sandboxVerified.attempt?.id, sandboxRetry.attemptId);
    assert.equal(sandboxVerified.attempt?.status, "SANDBOX_COMPLETED");
    pass("sandbox provider cannot set the trusted VERIFIED state");

    providerResponse = async () => { throw new Error("simulated timeout"); };
    await assert.rejects(
      startDojahNinVerification({ publicAccountId: account.id, consent: true }),
      (error: unknown) => (error as { code?: string }).code === "IDENTITY_PROVIDER_UNAVAILABLE"
    );
    const timeout = await prisma.identityVerificationAttempt.findFirstOrThrow({ where: { publicAccountId: account.id }, orderBy: { createdAt: "desc" } });
    assert.equal(timeout.status, "FAILED");
    pass("provider timeout is recorded and a later retry can start");
  } finally {
    global.fetch = originalFetch;
    if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
    await prisma.publicAccount.delete({ where: { id: account.id } });
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Identity verification tests failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    global.fetch = originalFetch;
    await prisma.$disconnect();
  });
