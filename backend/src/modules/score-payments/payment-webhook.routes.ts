import { Router, type Request } from "express";
import { validatePaymentWebhookSignature, processPaymentWebhook } from "./score-payments.service";

export const paymentWebhookRoutes = Router();

const paths = [
  ["/webhooks/paystack", "PAYSTACK"],
  ["/webhooks/flutterwave", "FLUTTERWAVE"],
  ["/webhooks/monnify", "MONNIFY"]
] as const;

for (const [path, provider] of paths) {
  paymentWebhookRoutes.post(path, async (req: Request & { rawBody?: Buffer }, res) => {
    const headers = Object.fromEntries(Object.entries(req.headers).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]));
    if (!validatePaymentWebhookSignature({ provider, rawBody: req.rawBody ?? Buffer.alloc(0), headers })) {
      res.sendStatus(401);
      return;
    }
    try {
      await processPaymentWebhook(provider, req.body);
      res.sendStatus(200);
    } catch {
      res.sendStatus(500);
    }
  });
}
