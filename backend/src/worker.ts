import { httpServerHandler } from "cloudflare:node";
import { createApp } from "./app";
import { deliverNotificationEmails } from "./modules/notifications/notification-email.service";

const app = createApp();
app.listen(8787);

export default {
  async fetch(request: Request, env: { ASSETS: { fetch(request: Request): Promise<Response> } }) {
    const pathname = new URL(request.url).pathname;
    if (pathname !== "/health" && !pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }
    return httpServerHandler({ port: 8787 })(request);
  },
  async scheduled(_controller: { scheduledTime: number; cron: string }, _env: unknown, context: { waitUntil(promise: Promise<unknown>): void }) {
    context.waitUntil(deliverNotificationEmails());
  }
};
