# RentSure API

Express + Prisma backend with:

- JWT access + refresh token rotation
- RentSure roles (`ADMIN`, `AGENT`, `LANDLORD`, `RENTER`)
- Request ID propagation (`x-request-id`)
- Audit logs persisted in Postgres
- Configurable rent-score engine for renters

## Key endpoints

- `GET /api/health`
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/verify-email`
- `POST /api/auth/refresh`
- `GET /api/rent-score/me`
- `GET /api/admin/rent-score/config`
- `PATCH /api/admin/rent-score/config`
- `POST /api/admin/rent-score/rules`
- `PATCH /api/admin/rent-score/rules/:ruleId`
- `GET /api/admin/rent-score/accounts`
- `GET /api/admin/rent-score/accounts/:publicAccountId`
- `POST /api/admin/rent-score/accounts/:publicAccountId/events`
- `DELETE /api/admin/rent-score/events/:eventId`

## Local demo logins

The local-only demo seed creates an active renter and a super-admin account. It refuses to run in production and only accepts a local PostgreSQL host.

1. Set `SEED_DEMO_DATA=true` in `backend/.env`.
2. From `backend/`, run `npm run seed:demo`.
3. Set `SEED_DEMO_DATA=false` after the accounts are created.

Both accounts sign in at `http://localhost:5173/login`:

| Role | Email | Password |
| --- | --- | --- |
| Renter | `renter.demo@rentsure.local` | `RentSureRenter2026` |
| Super admin | `admin.demo@rentsure.local` | `RentSureAdmin2026` |

These are local development credentials. Do not use them on a public deployment.

## Legacy identity data encryption

The hosted Dojah flow does not store new NIN/BVN values in RentSure. Older values can be moved out of the plaintext columns after configuring a 32-byte key:

1. Generate a key with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and store it as `SENSITIVE_DATA_ENCRYPTION_KEY` in `backend/.env` or your deployment secret manager.
2. Apply the Prisma migration with `npx prisma migrate deploy`.
3. Review your backup and environment, then explicitly run the migration script: `$env:ENCRYPT_LEGACY_IDENTIFIERS = 'true'; npm run encrypt:legacy-identifiers; Remove-Item Env:ENCRYPT_LEGACY_IDENTIFIERS`.

The script encrypts retained values with AES-256-GCM, stores only the last four digits for masked admin display, and clears the plaintext columns. Keep the key outside source control and back it up securely; losing it makes retained ciphertext unrecoverable.

## Payment gateway configuration

Paystack, Flutterwave and Monnify are server-side integrations. Set each provider's sandbox credentials and its `*_ENABLED=true` flag in `backend/.env` to expose that option to local users. Monnify also requires `MONNIFY_CONTRACT_CODE`; choose `MONNIFY_MODE=sandbox` for testing. Configure webhook signing secrets before adding public webhook URLs. Local callback URLs cannot receive provider webhooks; use a public HTTPS development tunnel for dashboard delivery.

Payment webhook endpoints are `/api/webhooks/paystack`, `/api/webhooks/flutterwave`, and `/api/webhooks/monnify`. Paystack's current timestamped `Paystack-Signature` uses `PAYSTACK_WEBHOOK_SECRET`; its legacy `x-paystack-signature` uses `PAYSTACK_SECRET_KEY`. Flutterwave uses `FLUTTERWAVE_WEBHOOK_SECRET_HASH`. Monnify production webhooks use `MONNIFY_SECRET_KEY`; unsigned Monnify sandbox webhooks are rejected. Every accepted event is matched to an internal reference and verified again against the provider API before payment state changes.

Run focused signature checks with `npm run test:payment-webhooks` from `backend`. This test validates signature handling only; it does not represent a live gateway transaction or a complete payment integration test.

Checkout initialization and payment verification run on the backend. Never grant value based only on a browser redirect. Provider webhook callbacks must be authenticated and re-verified against the provider API.
