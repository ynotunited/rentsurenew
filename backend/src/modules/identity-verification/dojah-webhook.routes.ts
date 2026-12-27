import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, type Request } from "express";
import { env } from "../../config/env";
import { processDojahWebhook } from "./dojah.service";

export const dojahWebhookRoutes = Router();

function validSignature(rawBody: Buffer, provided: string | undefined) {
  if (!env.DOJAH_WEBHOOK_SECRET || !provided || !/^[a-f\d]{64}$/i.test(provided)) return false;
  const expected = createHmac("sha256", env.DOJAH_WEBHOOK_SECRET).update(rawBody).digest();
  const received = Buffer.from(provided, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

dojahWebhookRoutes.post("/webhooks/dojah", async (req: Request & { rawBody?: Buffer }, res) => {
  if (!env.DOJAH_WEBHOOK_SECRET) {
    res.sendStatus(503);
    return;
  }
  if (!validSignature(req.rawBody ?? Buffer.alloc(0), req.header("x-dojah-signature"))) {
    res.sendStatus(401);
    return;
  }
  const body = req.body as { reference_id?: unknown; verification_status?: unknown };
  if (typeof body?.reference_id !== "string" || typeof body.verification_status !== "string") {
    res.sendStatus(400);
    return;
  }
  try {
    await processDojahWebhook({ referenceId: body.reference_id, providerStatus: body.verification_status });
    res.sendStatus(200);
  } catch {
    res.sendStatus(500);
  }
});
