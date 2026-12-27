# RentSure reviewer preview

The preview uses one Cloudflare Worker for the React/Vite app and Express API, with Neon PostgreSQL for data. This avoids the Render card requirement. Keep this preview limited to invited reviewers and test data.

## Safe first deploy

The root `wrangler.toml` serves `frontend/dist` as static assets and routes `/api/*` and `/health` through the Express Worker. The Worker uses Neon’s serverless Prisma adapter and runs the notification email queue on a ten-minute Cron Trigger. First deploy with `wrangler.bootstrap.toml`; that config has no public Worker URL and no scheduled job.

Before creating the preview branch, confirm the Neon `production` branch has no real renter data. Neon branches copy their parent’s data. If it contains real data, create a separate Neon project for preview instead.

From the repository root:

```powershell
npm ci
npm run build:preview
npx wrangler login
npx wrangler deploy --config wrangler.bootstrap.toml
```

After that bootstrap deploy, add Worker secrets through Wrangler’s interactive prompt, using the same bootstrap config. Do not paste secret values into chat or commit them:

```powershell
npx wrangler secret put DATABASE_URL --config wrangler.bootstrap.toml
npx wrangler secret put JWT_ACCESS_SECRET --config wrangler.bootstrap.toml
npx wrangler secret put JWT_REFRESH_SECRET --config wrangler.bootstrap.toml
npx wrangler secret put SENSITIVE_DATA_ENCRYPTION_KEY --config wrangler.bootstrap.toml
npx wrangler secret put APP_WEB_BASE_URL --config wrangler.bootstrap.toml
npx wrangler secret put APP_WEB_ALLOWED_ORIGINS --config wrangler.bootstrap.toml
```

`DATABASE_URL` should be Neon’s pooled connection string (`-pooler` in the hostname). Set both origin values to the final `https://rentsure-preview.<your-workers-subdomain>.workers.dev` origin. The subdomain is visible in Workers & Pages > Overview. You can add optional provider secrets later; keep Dojah in sandbox mode and payment gateways disabled.

Before opening a public URL, apply Prisma migrations to the dedicated Neon preview branch. Use a direct (non-pooler) Neon connection string for the migration command, and the pooled URL for the Worker secret. For example, enter the direct URL only at the local prompt:

```powershell
$env:DATABASE_URL = Read-Host "Direct Neon preview connection string"
npm exec --workspace=@rentsure/api -- prisma migrate deploy
Remove-Item Env:DATABASE_URL
```

Then, in Cloudflare Workers & Pages, open `rentsure-preview` > **Access** and enable the Worker-level Access policy for the production Worker. Add an Allow rule for `webxpresstech@gmail.com` and `ynotunited@gmail.com`, using One-time PIN as the login method. Worker-level Access protects every URL associated with the Worker. Only after Access is active, deploy the public reviewer URL and Cron Trigger:

```powershell
npx wrangler deploy
```

All migration directories are version controlled so `prisma migrate deploy` can apply the full history.

## Document uploads

Persistent document storage is required before testing identity-document uploads. Configure Cloudflare R2 with its S3-compatible endpoint and credentials, then set `S3_BUCKET_NAME`, `S3_REGION=auto`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_ENDPOINT` as Worker secrets. Leave `S3_PUBLIC_BASE_URL` unset so reads use signed URLs. The local filesystem fallback is disabled in Workers because it is not persistent.

## Reviewer access

The `workers.dev` URL is public until Cloudflare Access protects it. In Cloudflare Zero Trust, create a self-hosted Access application for the Worker hostname and add an allow policy for the reviewers’ exact email addresses. Do not share the URL until Access is active.

## Preview safety

- Use the dedicated Neon preview branch, not production data.
- Do not enter real NIN/BVN values or payment details.
- Keep Dojah in sandbox mode and payment providers disabled.
- Neon can scale compute to zero while idle, so first requests can take longer.
