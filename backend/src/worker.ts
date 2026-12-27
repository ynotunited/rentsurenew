import { httpServerHandler } from "cloudflare:node";

type WorkerBindings = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  [key: string]: unknown;
};

let serverStartup: Promise<void> | undefined;

function applyBindingsToProcessEnv(bindings: WorkerBindings) {
  for (const [name, value] of Object.entries(bindings)) {
    if (typeof value === "string") process.env[name] = value;
  }
}

async function ensureApiServer(bindings: WorkerBindings) {
  applyBindingsToProcessEnv(bindings);
  serverStartup ??= import("./app").then(({ createApp }) => {
    createApp().listen(8787);
  });
  await serverStartup;
}

export default {
  async fetch(request: Request, env: WorkerBindings) {
    const pathname = new URL(request.url).pathname;
    if (pathname !== "/health" && !pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    await ensureApiServer(env);
    return httpServerHandler({ port: 8787 })(request);
  },
  async scheduled(
    _controller: { scheduledTime: number; cron: string },
    env: WorkerBindings,
    context: { waitUntil(promise: Promise<unknown>): void }
  ) {
    context.waitUntil((async () => {
      applyBindingsToProcessEnv(env);
      const { deliverNotificationEmails } = await import("./modules/notifications/notification-email.service");
      await deliverNotificationEmails();
    })());
  }
};
