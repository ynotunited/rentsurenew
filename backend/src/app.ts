import { messagingRoutes } from "./modules/messaging/messaging.routes";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import type { Request } from "express";

import { requestContextMiddleware } from "./middleware/request-context.middleware";
import { errorMiddleware } from "./middleware/error.middleware";

import { healthRoutes } from "./modules/health/health.routes";
import { authRoutes } from "./modules/auth/auth.routes";
import { rentScoreRoutes } from "./modules/rent-score/rent-score.routes";
import { workspaceRoutes } from "./modules/workspace/workspace.routes";
import { renterRoutes } from "./modules/renter/renter.routes";
import { storageRoutes } from "./modules/storage/storage.routes";
import { mailPreviewRoutes } from "./modules/mail-preview/mail-preview.routes";
import { userManagementRoutes } from "./modules/user-management/user-management.routes";
import { notificationsRoutes } from "./modules/notifications/notifications.routes";
import { newsletterRoutes } from "./modules/newsletter/newsletter.routes";
import { env } from "./config/env";
import { dojahWebhookRoutes } from "./modules/identity-verification/dojah-webhook.routes";
import { paymentWebhookRoutes } from "./modules/score-payments/payment-webhook.routes";

function allowedCorsOrigins() {
  const values = new Set<string>();

  if (env.APP_WEB_BASE_URL?.trim()) {
    values.add(env.APP_WEB_BASE_URL.replace(/\/+$/, ""));
  }
  for (const origin of env.APP_WEB_ALLOWED_ORIGINS) values.add(origin);

  if (process.env.NODE_ENV !== "production") {
    values.add("http://localhost:5173");
    values.add("http://127.0.0.1:5173");
  }

  return values;
}

export function createApp() {
  const app = express();
  const allowedOrigins = allowedCorsOrigins();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.use(requestContextMiddleware);
  app.use(
    cors({
      origin(origin, callback) {
        const isLocalDevelopmentOrigin =
          process.env.NODE_ENV !== "production" &&
          /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin ?? "");

        if (!origin || allowedOrigins.has(origin) || isLocalDevelopmentOrigin) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      }
    })
  );
  app.use(express.json({
    limit: "10mb",
    verify(req, _res, buffer) {
      (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    }
  }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(morgan("dev"));
  if (process.env.RENTSURE_WORKER !== "true") {
    app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));
  }

  app.use("/api", healthRoutes);
  app.use("/api", authRoutes);
  app.use("/api", rentScoreRoutes);
  app.use("/api", workspaceRoutes);
  app.use("/api", renterRoutes);
  app.use("/api", storageRoutes);
  app.use("/api", userManagementRoutes);
  app.use("/api", notificationsRoutes);
  app.use("/api", newsletterRoutes);
  app.use("/api", messagingRoutes);
  app.use("/api", dojahWebhookRoutes);
  app.use("/api", paymentWebhookRoutes);
  if (process.env.NODE_ENV !== "production") {
    app.use("/api", mailPreviewRoutes);
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Route not found"
      }
    });
  });

  app.use(errorMiddleware);

  return app;
}
