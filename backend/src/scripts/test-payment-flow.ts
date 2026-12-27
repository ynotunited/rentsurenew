import assert from "node:assert/strict";
import { prisma } from "../prisma/client";
import { env } from "../config/env";
import { processPaymentWebhook } from "../modules/score-payments/score-payments.service";

type Provider = "PAYSTACK" | "FLUTTERWAVE" | "MONNIFY";
type Outcome = "paid" | "failed" | "amount-mismatch";

const originalFetch = global.fetch;
const originalSecrets = {
  paystack: env.PAYSTACK_SECRET_KEY,
  flutterwave: env.FLUTTERWAVE_SECRET_KEY,
  monnifyApi: env.MONNIFY_API_KEY,
  monnifySecret: env.MONNIFY_SECRET_KEY,
  monnifyEnabled: env.MONNIFY_ENABLED
};
const scenarios = new Map<string, { provider: Provider; outcome: Outcome; amount: number }>();
const verificationCalls = new Map<string, number>();

function verifyUrl(url: string) {
  const parsed = new URL(url);
  let reference: string | undefined;
  if (parsed.hostname === "api.paystack.co") reference = decodeURIComponent(parsed.pathname.split("/").at(-1) ?? "");
  if (parsed.hostname === "api.flutterwave.com") reference = parsed.searchParams.get("tx_ref") ?? undefined;
  if (parsed.hostname === "sandbox.monnify.com") reference = parsed.searchParams.get("paymentReference") ?? undefined;
  return reference;
}

function providerResponse(provider: Provider, outcome: Outcome, reference: string, amount: number) {
  const paid = outcome === "paid";
  const value = outcome === "amount-mismatch" ? Math.max(0, amount - 1) : amount;
  if (provider === "PAYSTACK") {
    return { status: true, data: { status: paid || outcome === "amount-mismatch" ? "success" : "failed", reference, amount: value * 100, currency: "NGN", paid_at: new Date().toISOString() } };
  }
  if (provider === "FLUTTERWAVE") {
    return { status: "success", data: { status: paid || outcome === "amount-mismatch" ? "successful" : "failed", tx_ref: reference, amount: value, currency: "NGN", created_at: new Date().toISOString() } };
  }
  return { requestSuccessful: true, responseBody: { paymentStatus: paid || outcome === "amount-mismatch" ? "PAID" : "FAILED", paymentReference: reference, amountPaid: value, currencyCode: "NGN", transactionReference: `txn_${reference}`, paidOn: new Date().toISOString() } };
}

function webhookBody(provider: Provider, reference: string) {
  if (provider === "PAYSTACK") return { event: "charge.success", data: { reference } };
  if (provider === "FLUTTERWAVE") return { event: "charge.completed", data: { tx_ref: reference } };
  return { eventType: "SUCCESSFUL_TRANSACTION", eventData: { paymentReference: reference } };
}

async function main() {
  const email = `payment-flow-test-${Date.now()}@example.com`;
  let accountId: string | undefined;
  try {
    env.PAYSTACK_SECRET_KEY = "test-paystack-secret";
    env.FLUTTERWAVE_SECRET_KEY = "test-flutterwave-secret";
    env.MONNIFY_API_KEY = "test-monnify-key";
    env.MONNIFY_SECRET_KEY = "test-monnify-secret";
    env.MONNIFY_ENABLED = true;

    global.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/login")) {
        return new Response(JSON.stringify({ requestSuccessful: true, responseBody: { accessToken: "test-monnify-token" } }), { status: 200 });
      }
      const reference = verifyUrl(url);
      assert.ok(reference, `Unexpected provider request URL: ${url}`);
      const scenario = scenarios.get(reference);
      assert.ok(scenario, `Missing scenario for ${reference}`);
      verificationCalls.set(reference, (verificationCalls.get(reference) ?? 0) + 1);
      return new Response(JSON.stringify(providerResponse(scenario.provider, scenario.outcome, reference, scenario.amount)), { status: 200 });
    };

    const account = await prisma.publicAccount.create({
      data: {
        accountType: "RENTER", entityType: "INDIVIDUAL", firstName: "Payment", lastName: "Flow Test",
        email, passwordHash: "test-only-hash", phone: "09000000001", state: "Lagos", city: "Ikeja",
        address: "Test Street", status: "ACTIVE", emailVerifiedAt: new Date()
      }
    });
    accountId = account.id;

    const providers: Provider[] = ["PAYSTACK", "FLUTTERWAVE", "MONNIFY"];
    for (const provider of providers) {
      for (const outcome of ["paid", "failed", "amount-mismatch"] as const) {
        const reference = `payment_flow_${provider.toLowerCase()}_${outcome}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
        const amount = 1500;
        scenarios.set(reference, { provider, outcome, amount });
        await prisma.rentScorePayment.create({
          data: { requestedByAccountId: account.id, provider, status: "PENDING_ACTION", amountNgn: amount, currency: "NGN", reference }
        });
        await processPaymentWebhook(provider, webhookBody(provider, reference));
        const payment = await prisma.rentScorePayment.findUniqueOrThrow({ where: { reference } });
        assert.equal(payment.status, outcome === "paid" ? "SUCCEEDED" : "FAILED", `${provider} ${outcome} payment state`);
        assert.equal(payment.amountNgn, amount, "stored amount remains server-controlled");
        console.log(`PASS ${provider} ${outcome} verification`);
        if (outcome === "paid") {
          await processPaymentWebhook(provider, webhookBody(provider, reference));
          assert.equal(verificationCalls.get(reference), 1, `${provider} duplicate webhook is idempotent`);
          console.log(`PASS ${provider} duplicate webhook is idempotent`);
        }
      }
    }
  } finally {
    global.fetch = originalFetch;
    env.PAYSTACK_SECRET_KEY = originalSecrets.paystack;
    env.FLUTTERWAVE_SECRET_KEY = originalSecrets.flutterwave;
    env.MONNIFY_API_KEY = originalSecrets.monnifyApi;
    env.MONNIFY_SECRET_KEY = originalSecrets.monnifySecret;
    env.MONNIFY_ENABLED = originalSecrets.monnifyEnabled;
    if (accountId) await prisma.publicAccount.delete({ where: { id: accountId } });
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
