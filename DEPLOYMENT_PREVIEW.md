# RentSure reviewer preview

The preview uses one Cloudflare Worker for the React/Vite app and Express API, with Neon PostgreSQL for data. This avoids the Render card requirement. Keep this preview limited to invited reviewers and test data.

## Build and deploy

The root `wrangler.toml` serves `frontend/dist` as static assets and routes `/api/*` and `/health` through the Express Worker. The Worker uses Neon’s serverless Prisma adapter and runs the notification email queue on a ten-minute Cron Trigger.

From the repository root:

```powershell
npm ci
npm run build:preview
npx wrangler login
npx wrangler deploy
```

Before the first deploy, set Worker secrets using Wrangler’s interactive prompt. Do not paste or commit secret values:

```powershell
npx wrangler secret put DATABASE_URL
npx wrangler secret put JWT_ACCESS_SECRET
npx wrangler secret put JWT_REFRESH_SECRET
npx wrangler secret put SENSITIVE_DATA_ENCRYPTION_KEY
npx wrangler secret put APP_WEB_BASE_URL
npx wrangler secret put APP_WEB_ALLOWED_ORIGINS
```

`DATABASE_URL` should be Neon’s pooled connection string (`-pooler` in the hostname). `APP_WEB_BASE_URL` should be the deployed Worker origin, and `APP_WEB_ALLOWED_ORIGINS` should contain that exact origin. You can add optional provider secrets later; keep Dojah in sandbox mode and payment gateways disabled.

Apply Prisma migrations to the dedicated Neon preview branch before serving real reviewer signups. All migration directories are now intended to be version controlled; `prisma migrate deploy` needs the full migration history.

## Document uploads

Persistent document storage is required before testing identity-document uploads. Configure Cloudflare R2 with its S3-compatible endpoint and credentials, then set `S3_BUCKET_NAME`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_ENDPOINT` as Worker secrets. Leave `S3_PUBLIC_BASE_URL` unset so reads use signed URLs. The local filesystem fallback is disabled in Workers because it is not persistent.

## Reviewer access

The `workers.dev` URL is public until Cloudflare Access protects it. In Cloudflare Zero Trust, create a self-hosted Access application for the Worker hostname and add an allow policy for the reviewers’ exact email addresses. Do not share the URL until Access is active.

## Preview safety

- Use the dedicated Neon preview branch, not production data.
- Do not enter real NIN/BVN values or payment details.
- Keep Dojah in sandbox mode and payment providers disabled.
- Neon can scale compute to zero while idle, so first requests can take longer.
