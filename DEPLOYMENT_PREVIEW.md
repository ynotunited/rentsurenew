# Reviewer preview deployment

This setup keeps the existing React/Vite, Express, Prisma, and PostgreSQL architecture. It is for a limited reviewer preview, not production use with real renter identity or payment data.

## Services

- Cloudflare Pages builds `frontend/dist` from GitHub. Set the production branch to `main`; Cloudflare can create preview deployments for pull requests and configured branches.
- Render runs the existing Node API using the root `render.yaml` blueprint. Its free web service can spin down while idle, so the first API request after inactivity may be slow.
- Neon supplies PostgreSQL. Its current free plan includes 100 compute hours and 1 GB storage per project; exceeding the free allowance suspends compute until the usage period resets. See [Neon plan limits](https://neon.com/docs/introduction/plans).
- Cloudflare Access should allow only the reviewer email addresses on the Pages hostname(s). Apply it to the production Pages hostname and any stable preview branch alias that reviewers will use.

## Cloudflare Pages build settings

- Repository: `ynotunited/rentsurenew`
- Production branch: `main`
- Root directory: `/`
- Build command: `npm ci && npm run build --workspace=@rentsure/web`
- Build output directory: `frontend/dist`
- Environment variable for both Production and Preview: `VITE_API_BASE_URL=https://<render-api-host>`
- Configure preview builds for the chosen reviewer branch, for example `preview`.

The `wrangler.toml` records the Pages project name and output directory. The `frontend/public/_redirects` file routes client-side React paths to `index.html`.

## Render and Neon setup

1. Create a Neon PostgreSQL project for the preview environment and copy its PostgreSQL connection string. Keep it private and do not commit it.
2. In Render, create a Blueprint from this repository and apply `render.yaml`.
3. Set `DATABASE_URL` to the Neon connection string in Render. The API build runs `prisma migrate deploy` against that database.
4. After Render creates the service, set `APP_API_BASE_URL` to its HTTPS URL.
5. Set `APP_WEB_BASE_URL` to the Cloudflare Pages production hostname and `APP_WEB_ALLOWED_ORIGINS` to a comma-separated list of the exact production and stable preview origins. Do not use a wildcard.
6. Keep Dojah in sandbox mode. Leave payment providers disabled. Add email credentials only if reviewer signup and verification mail are needed.
7. Deploy the API, then deploy the Pages site with the API URL in `VITE_API_BASE_URL`.

## Reviewer access

In Cloudflare Zero Trust, create a self-hosted Access application for the Pages hostname and add an `Allow` policy containing the reviewers’ exact email addresses. For changing deployment URLs, protect a stable named branch alias rather than a per-commit hash URL. Do not commit reviewer email addresses or provider credentials.

Git-connected Pages deployments follow branch pushes and provide PR preview URLs. Access does not create separate databases; all preview and production UI deployments point to the configured preview API and database unless separate environment variables and services are created.

## Preview safety

- Do not use real NIN/BVN, payment credentials, or production renter data in this preview.
- Use dedicated preview secrets and a dedicated Neon database.
- Leave all payment gateways disabled and Dojah in sandbox mode.
- Free hosting and database quotas can suspend service or cause cold starts. This is suitable for invited reviewers, not an always-on production launch.
