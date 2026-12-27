import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { env } from "../config/env";
import { validatePaymentWebhookSignature } from "../modules/score-payments/score-payments.service";

async function main() {
  const original = {
    paystack: env.PAYSTACK_WEBHOOK_SECRET,
    paystackSecret: env.PAYSTACK_SECRET_KEY,
    flutterwave: env.FLUTTERWAVE_WEBHOOK_SECRET_HASH,
    monnifyMode: env.MONNIFY_MODE,
    monnifySecret: env.MONNIFY_SECRET_KEY
  };
  const rawBody = Buffer.from(JSON.stringify({ event: "charge.success", data: { reference: "test_ref" } }));
  try {
    env.PAYSTACK_WEBHOOK_SECRET = "paystack-test-secret";
    const timestamp = Math.floor(Date.now() / 1000);
    const paystackSig = createHmac("sha512", env.PAYSTACK_WEBHOOK_SECRET).update(`${timestamp}.`).update(rawBody).digest("hex");
    assert.equal(validatePaymentWebhookSignature({ provider: "PAYSTACK", rawBody, headers: { "paystack-signature": `t=${timestamp},v1=whk_test:${paystackSig}` } }), true);
    assert.equal(validatePaymentWebhookSignature({ provider: "PAYSTACK", rawBody, headers: { "paystack-signature": `t=${timestamp - 301},v1=whk_test:${paystackSig}` } }), false);
    env.PAYSTACK_SECRET_KEY = "paystack-api-test-secret";
    const paystackLegacySig = createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
    assert.equal(validatePaymentWebhookSignature({ provider: "PAYSTACK", rawBody, headers: { "x-paystack-signature": paystackLegacySig } }), true);
    assert.equal(validatePaymentWebhookSignature({ provider: "PAYSTACK", rawBody, headers: {} }), false);

    env.FLUTTERWAVE_WEBHOOK_SECRET_HASH = "flutterwave-test-hash";
    assert.equal(validatePaymentWebhookSignature({ provider: "FLUTTERWAVE", rawBody, headers: { "verif-hash": "flutterwave-test-hash" } }), true);
    assert.equal(validatePaymentWebhookSignature({ provider: "FLUTTERWAVE", rawBody, headers: { "verif-hash": "wrong" } }), false);

    env.MONNIFY_SECRET_KEY = "monnify-test-secret";
    env.MONNIFY_MODE = "sandbox";
    const monnifySig = createHmac("sha512", env.MONNIFY_SECRET_KEY).update(rawBody).digest("hex");
    assert.equal(validatePaymentWebhookSignature({ provider: "MONNIFY", rawBody, headers: { "monnify-signature": monnifySig } }), false);
    env.MONNIFY_MODE = "production";
    assert.equal(validatePaymentWebhookSignature({ provider: "MONNIFY", rawBody, headers: { "monnify-signature": monnifySig } }), true);
    const monnifyConcatenatedHash = createHash("sha512").update(env.MONNIFY_SECRET_KEY).update(rawBody).digest("hex");
    assert.equal(validatePaymentWebhookSignature({ provider: "MONNIFY", rawBody, headers: { "monnify-signature": monnifyConcatenatedHash } }), true);
    assert.equal(validatePaymentWebhookSignature({ provider: "MONNIFY", rawBody, headers: {} }), false);
  } finally {
    env.PAYSTACK_WEBHOOK_SECRET = original.paystack;
    env.PAYSTACK_SECRET_KEY = original.paystackSecret;
    env.FLUTTERWAVE_WEBHOOK_SECRET_HASH = original.flutterwave;
    env.MONNIFY_MODE = original.monnifyMode;
    env.MONNIFY_SECRET_KEY = original.monnifySecret;
  }
  console.log("Payment webhook signature tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
