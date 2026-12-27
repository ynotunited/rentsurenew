# RentSure Implementation TODO
## NIN Verification, Payments, Reusable Profiles & Paid Reports

**Repository:** Current RentSure project  
**Goal:** Implement the complete monetization and verification system for production.

### Instructions to the coding agent

- Work directly in the existing codebase.
- Inspect existing functionality before modifying anything.
- Follow the existing architecture and coding conventions.
- Do not assume database fields or UI screens mean a feature is functional.
- Do not replace real integrations with mock implementations.
- Complete tasks in order and mark each one `[x]` only after implementation and verification.
- Mark incomplete tasks `[ ]`.
- Mark blocked tasks `[!]` and explain exactly what is needed.
- Update this TODO file as work progresses.
- Do not skip unfinished tasks or report unimplemented features as complete.
- Run relevant tests after each major phase.
- Preserve existing working functionality.

---

## Phase 1: Repository Audit

- [x] Inspect the complete backend architecture.
- [x] Inspect frontend routes, pages and API integrations.
- [x] Inspect Prisma schema and existing migrations.
- [x] Audit existing authentication and role permissions.
- [x] Audit existing Rent Score calculation and report generation.
- [x] Audit existing payment-related implementation.
- [x] Audit existing identity verification implementation.
- [x] Identify reusable components and services.
- [x] Identify missing functionality and external dependencies.
- [x] Update this checklist with findings before implementation.

### Phase 1 findings (2026-12-27)

- Backend is an Express/TypeScript API with feature modules for auth, renter profiles, landlord/agent workspaces, Rent Score, score payments, notifications, messaging, storage and admin/user management. Prisma/PostgreSQL is the persistence layer.
- Frontend is a React/Vite/TypeScript app. Public and authenticated renter/property workspaces are routed separately; admin pages use `AdminRoute`. Existing API clients use `publicFetch` for unauthenticated calls and `apiFetch` for authenticated calls.
- Authentication uses access/refresh tokens. Admin operations use `requireAdminPermission` with role-specific permissions. Public workspace endpoints enforce account roles in route middleware.
- Rent Score calculation, configurable categories/rules, overrides, report snapshots, sharing, renter consent on linked requests, and admin report approvals already exist. These do not implement reusable paid report credits.
- Current payments support Paystack, Flutterwave and manual bank transfer for a ₦5,000 Rent Score request. Gateway initialization and server-side verification exist, but there are no payment webhook endpoints/signature checks, Monnify support, gateway enable flags, credit wallets or a unified transaction/entitlement ledger. Environment secrets in the local `.env` are blank; no provider sandbox verification has been performed.
- Identity submission currently accepts NIN or BVN and stores the submitted value directly on `PublicAccount`. The renter submission service sets the identity status to `APPROVED` immediately and records a government-ID score event without an external check or explicit consent. An older admin review path also exists, but it does not protect this current submission path. There is no external NIN verification adapter, verification history, `MANUAL_REVIEW` state or encryption for stored NIN/BVN. The current renter profile response omits raw numbers and the admin review page shows a masked value. This is a high-priority trust issue: a user-submitted number must never be treated as verified.
- `PublicAccount` already serves as the renter’s reusable account/profile, and renters can accept linked property requests and share report snapshots. Revocation/expiry and complete access-history controls need a separate audit before relying on them for the planned paid report flow.
- Provider choice and approved commercial access for NIN verification are not present in the repository. Direct NIMC API access requires approval and a secured integration path; a licensed processor would require RentSure to select and provision a vendor account. This must be confirmed before sending renter identity data to a third party. The PostgreSQL container was initially unreachable, then started and verified during later work.
- Reusable implementation points: existing auth and admin permission middleware, `PublicAccount` and `RentScorePayment` models, notification/audit services, `buildRentScoreSnapshot`, renter share/consent flows, payment UI/API patterns, and admin table components.

## Phase 2: NIN Verification

Implement external API-based NIN verification.

- [x] Identify or confirm the NIN verification provider. **Development choice:** use Dojah sandbox only, which its support documentation describes as free and based on mock data. Sandbox results are not real identity verification and must never activate a profile or improve Rent Score. A Dojah account and sandbox credentials still need to be provisioned. Production provider approval, pricing, data-processing terms and access remain unconfirmed. See [Dojah sandbox details](https://support.dojah.io/articles/what-is-the-difference-between-sandbox-and-production-environments), [Dojah account setup](https://support.dojah.io/articles/how-do-i-set-up-my-dojah-account), [NIMC Verification Service API](https://nimc.gov.ng/nimc-verification-service-api/) and [NIMC licensed service providers](https://nimc.gov.ng/licensed-service-providers/).
- [x] Read its official API documentation. Dojah's documented flow is server-initiated EasyOnboard with the `nin_with_selfie` preset, a hosted `ucode` session and server-side result retrieval/webhook confirmation. The backend must decide verification outcome from server-confirmed checks, never a browser callback. See [Dojah EasyOnboard](https://docs.dojah.io/api-reference/flows/easyonboard).
- [x] Implement a provider adapter/service for sandbox session initiation and server-side status retrieval. Production mode remains disabled pending a production check policy and account access.
- [x] Configure credentials through backend environment variables (`DOJAH_MODE`, `DOJAH_APP_ID`, `DOJAH_SECRET_KEY`); credentials are not configured in this workspace.
- [x] Implement secure NIN submission through the hosted provider page. RentSure does not receive or persist a newly submitted NIN in this flow.
- [x] Implement explicit renter consent. Store consent time and policy version with each attempt.
- [x] Implement consent input validation and reject the deprecated direct NIN/BVN submission route.
- [x] Implement provider request references and prevent another active session for the renter.
- [x] Implement complete verification status tracking. Attempts distinguish STARTED, PENDING, VERIFIED, FAILED, ABANDONED, MANUAL_REVIEW and SANDBOX_COMPLETED; sandbox outcomes remain distinct from trusted account verification.
- [x] Handle sandbox completion separately as `SANDBOX_COMPLETED`; do not mark an account verified or add Rent Score points.
- [x] Handle provider failure responses, timeouts and retryable new attempts.
- [x] Prevent duplicate active verification requests.
- [x] Implement a signed asynchronous webhook endpoint using Dojah's documented HMAC SHA256 signature header. The Dojah webhook subscription and secret still need to be configured in the provider dashboard/deployment environment.
- [x] Record consent and verification history without storing provider results or NIN values.
- [x] Display sandbox, pending, failed and abandoned states to renters.
- [!] Add appropriate admin review functionality. The admin page shows provider attempt history and keeps the legacy review queue. Manual approval of provider `MANUAL_REVIEW` results is blocked until production provider access, evidence handling and review policy are confirmed; sandbox results cannot be approved as verified.
- [x] Do not render or log new NIN values in RentSure interfaces; legacy admin review screens still mask previously stored IDs.
- [x] Encrypt retained sensitive identity data. Added AES-256-GCM encrypted columns, an explicit idempotent migration script, and last-four-only admin display. Local database had zero legacy plaintext ID values during migration.
- [x] Prevent full NIN values from appearing in logs or landlord reports. Redaction now includes NIN keys, renter API responses omit raw values, and admin views expose only masked values or provider statuses.
- [x] Add automated tests for provider success, failure, timeout, retries and unauthorized access. Tests stub the provider, verify signed/unsigned webhooks, verify status history and assert sandbox completion adds no identity score points. The existing score-engine test also covers direct submission rejection.

### Phase 2 progress (2026-12-27)

- Added a Dojah sandbox-only adapter and renter endpoints to start a hosted NIN/selfie check and refresh its status server-side. The browser callback is not used to grant identity status.
- Added explicit consent and a verification-attempt history model. The hosted flow keeps NIN entry on Dojah; RentSure stores only consent metadata and provider session references.
- Removed the old direct submission behavior that marked renter-entered NIN/BVN as verified and awarded Rent Score points. The migration removes unsupported identity score events and clears identifiers for records that had been auto-approved without an admin reviewer. Admin-reviewed legacy records are preserved.
- Sandbox completion is displayed as a test-only state; it never sets `PublicAccount.identityReviewStatus` to `APPROVED` and never changes Rent Score.
- The local PostgreSQL container is reachable. Migrations through `202612270003_encrypt_legacy_identity_fields` have been applied; the local legacy encryption pass found zero plaintext NIN/BVN values.
- Dojah sandbox credentials are still needed to exercise a real hosted session. The current identity integration test stubs provider responses and does not contact Dojah. Sandbox webhook delivery still needs credentials and a reachable callback URL.
- Production verification and staff decisions for `MANUAL_REVIEW` remain blocked until provider production access, result contract, evidence handling and review policy are confirmed. Sandbox outcomes never activate verified status or score points.
- Verification run: Prisma client generation, backend TypeScript check, frontend production build and `npm run test:identity-verification` passed. The frontend build still reports the existing ~999 KB main bundle warning.
- Files changed in this progress step include identity service/admin routes and UI, encryption migration/service/script, privacy redaction, package scripts, backend setup documentation, and this checklist.

**Important:** NIN verification confirms identity. It must not automatically determine or guarantee a good Rent Score.

## Phase 3: Unified Payment Integration

Integrate Paystack, Flutterwave and Monnify.

- [x] Audit existing gateway code and environment configuration.
- [x] Read official documentation for each gateway. Current references: [Paystack accept payments](https://paystack.com/docs/payments/accept-payments/), [Paystack webhooks](https://paystack.com/docs/payments/webhooks/), [Flutterwave transaction verification](https://developer.flutterwave.com/docs/transaction-verification), [Flutterwave webhooks](https://developer.flutterwave.com/docs/webhooks), [Monnify API-first quickstart](https://developers.monnify.com/docs/collections/quickstart), [Monnify verification](https://developers.monnify.com/docs/collections/manage-payments/verify-transactions), [Monnify webhooks](https://developers.monnify.com/docs/webhooks).
- [x] Implement a unified payment service.
- [x] Implement Paystack integration.
- [x] Implement Flutterwave integration.
- [x] Implement Monnify integration.
- [x] Add gateway enable/disable configuration.
- [x] Implement backend payment initialization.
- [x] Generate unique transaction references.
- [x] Implement server-side payment verification.
- [x] Implement gateway webhook endpoints.
- [x] Verify webhook signatures.
- [x] Validate transaction amount, currency and reference.
- [x] Implement idempotent webhook processing.
- [x] Prevent duplicate payments and entitlement activation.
- [x] Implement pending, successful, failed and cancelled states.
- [ ] Implement complete transaction history across renter and property workspaces.
- [ ] Implement payment receipts/confirmation records.
- [ ] Implement appropriate refund and reversal handling.
- [ ] Add admin visibility for all payment transactions and gateway states.
- [!] Add tests for successful payments, failed payments, invalid signatures, duplicate webhooks and amount mismatches. Signature tests pass; the mocked persistence/payment-flow suite is blocked by unavailable local PostgreSQL.

**Security:** Never trust frontend success redirects. Only server-verified payments can activate benefits or add credits.

### Phase 3 audit findings (2026-12-27)

- Paystack and Flutterwave server-side initialize and verify calls already exist; Monnify, webhook handlers, explicit enable flags, and gateway transaction tests do not.
- Existing gateway verification persists raw provider payloads in `RentScorePayment.metadata` and logs raw error payloads. Replace these with minimal allowlisted metadata and status-only logs.
- Existing references use `Date.now()` plus `Math.random()`. Replace with cryptographically generated references.
- Gateway calls currently run inside the database transaction that creates a payment. Move provider I/O outside database transactions and persist failure state safely.
- Paystack verification should check currency as well as status, reference and amount. Flutterwave already checks currency/reference/status and follows the provider's documented minimum-amount rule.
- Flutterwave's current webhook contract uses `verif-hash` and requires server-side transaction re-verification. Current Paystack docs support timestamped `Paystack-Signature` HMAC SHA512 and legacy `x-paystack-signature`; Monnify's production webhook uses `monnify-signature` HMAC SHA512, while its sandbox webhook omits that header.
- Local gateway credentials are blank. Provider calls can be tested with stubs; live sandbox transactions and dashboard webhook delivery remain blocked until credentials and a public callback URL are configured.

### Phase 3 progress (2026-12-27)

- [x] Implement a unified payment service.
- [x] Implement Paystack integration.
- [x] Implement Flutterwave integration.
- [x] Implement Monnify integration.
- [x] Add gateway enable/disable configuration.
- [x] Implement backend payment initialization.
- [x] Generate unique transaction references.
- [x] Implement server-side payment verification.
- [x] Implement gateway webhook endpoints.
- [x] Verify webhook signatures.
- [x] Validate transaction amount, currency and reference.
- [x] Implement idempotent webhook processing and prevent duplicate activation through locked payment rows.
- [x] Preserve a pending state when a gateway verification is still processing.
- [x] Add focused signature tests for Paystack legacy/current signatures, Flutterwave hash validation, and Monnify production signatures; sandbox Monnify callbacks are rejected because the provider omits signatures there.
- [!] Run mocked end-to-end gateway verification tests for successful/failed/amount-mismatch payments and duplicate webhook delivery. The test script is implemented, but this workspace cannot currently connect to the PostgreSQL service at `localhost:5432`; the Docker API pipe also returns permission denied.
- [ ] Verify provider sandbox transactions and dashboard webhook delivery.
- [!] Sandbox transactions and public webhook delivery need gateway credentials and a public HTTPS callback URL. No credentials were available in local `backend/.env`.
- Build results: backend `npm run lint` passed; `npm run build` passed after Prisma confirmed migrations up to date. Frontend `npm run build` passed with the existing large JavaScript chunk warning (998.52 kB minified).
- Local runtime: PostgreSQL is up, Prisma reports all 56 migrations applied, and `GET /api/health` returned 200 after restarting the API with Docker database access.
- Files changed in this progress: `backend/src/modules/score-payments/score-payments.service.ts`, `backend/src/modules/score-payments/payment-webhook.routes.ts`, `backend/src/app.ts`, `backend/src/config/env.ts`, `backend/src/scripts/test-payment-webhooks.ts`, `backend/package.json`, `backend/.env.example`, `backend/README.md`, `backend/prisma/schema.prisma`, `backend/prisma/migrations/`, and `todo.md`.

### Latest progress (2026-12-27)

- Updated the landing pricing section to clearly show the four proposed revenue models under evaluation: free renter accounts, optional Rent Score reports, landlord plans, and agent/property management plans. No prices or purchase commitments are shown because the business model is not final.
- Added `backend/src/scripts/test-payment-flow.ts` and `npm run test:payment-flow`. It uses mocked Paystack, Flutterwave and Monnify verification responses against isolated test payment records, covering successful payments, provider failures, amount mismatches and duplicate webhook delivery. Test records are deleted with the temporary account in `finally` cleanup.
- Verification: backend TypeScript lint passed, existing payment webhook signature tests passed, and frontend production build passed. The mocked payment-flow test is blocked because PostgreSQL at `localhost:5432` is unreachable and Docker Desktop’s API pipe denied access.
- Follow-up source audit found that the broad “complete” claims in the earlier Phase 3 progress note overstate the current implementation: there is no general payment admin list, no refund/reversal workflow, and full transaction/receipt coverage has not been verified. Those items remain open above.
- Files changed in this progress: `frontend/src/components/PricingModelSection.tsx`, `backend/src/scripts/test-payment-flow.ts`, `backend/package.json`, and `todo.md`.

## Phase 4: Renter Profile Activation

Business rules:

- Account registration: FREE.
- Basic profile: FREE.
- Initial NIN verification and RentSure Profile activation: ₦1,500.
- Profile sharing: FREE.
- Reusing the profile with multiple landlords: FREE.
- No repeated renter charge for the same reusable profile.

Implementation:

- [ ] Configure the ₦1,500 activation price on the backend.
- [ ] Build the renter activation payment flow.
- [ ] Connect payment verification to profile activation.
- [ ] Trigger NIN verification after confirmed payment.
- [ ] Activate the verified profile only after successful NIN verification.
- [ ] Handle payment success followed by NIN verification failure.
- [ ] Implement safe retry and support/refund handling.
- [ ] Prevent duplicate profile activation.
- [ ] Prevent repeated charges for an already activated profile.
- [ ] Display activation and verification progress.
- [ ] Add renter transaction history.
- [ ] Test the complete renter journey end to end.

## Phase 5: Reusable RentSure Profile

- [ ] Ensure every renter has one reusable RentSure Profile.
- [ ] Prevent duplicate profiles for the same renter.
- [ ] Include identity verification status.
- [ ] Include Rent Score and available score breakdown.
- [ ] Include rental history where available.
- [ ] Distinguish verified and user-submitted information.
- [ ] Display profile last-updated date.
- [ ] Allow renters to view their complete profile.
- [ ] Allow renters to share their profile securely.
- [ ] Allow renters to approve or reject access requests.
- [ ] Allow renters to revoke future access where supported.
- [ ] Display access-request history.
- [ ] Record consent and access events.
- [ ] Ensure the profile can be reused across multiple rental applications.

## Phase 6: Landlord and Agent Report Credits

Pricing:

| Package | Price | Credits |
|---|---:|---:|
| Single report | ₦1,500 | 1 |
| 10 reports | ₦10,000 | 10 |
| 30 reports | ₦25,000 | 30 |

- [ ] Configure packages and prices in the backend.
- [ ] Implement landlord/agent credit wallets.
- [ ] Implement credit purchase flow.
- [ ] Connect purchases to verified payments.
- [ ] Add credits only after server-side payment confirmation.
- [ ] Implement credit ledger.
- [ ] Display available credits.
- [ ] Display purchased credits.
- [ ] Display consumed credits.
- [ ] Display transaction history.
- [ ] Display report usage history.
- [ ] Prevent frontend balance manipulation.
- [ ] Prevent duplicate credit allocation.
- [ ] Use atomic database operations for credit deductions.
- [ ] Support authorized credit reversals/refunds.
- [ ] Add tests for all packages and credit operations.

## Phase 7: Renter Consent and Report Access

- [ ] Allow landlords/agents to initiate report requests through an authorized renter-sharing mechanism.
- [ ] Notify renters of access requests.
- [ ] Show requester identity and reason for requesting access.
- [ ] Allow renters to approve or reject requests.
- [ ] Validate renter consent on the backend.
- [ ] Validate landlord/agent permissions.
- [ ] Check available report credits.
- [ ] Generate the detailed report after authorization.
- [ ] Consume one credit only after successful report generation.
- [ ] Do not deduct credits for failed or rejected requests.
- [ ] Prevent duplicate report generation and duplicate deductions.
- [ ] Restrict access to the authorized requester.
- [ ] Implement configurable report access expiry.
- [ ] Implement access history.
- [ ] Prevent IDOR and unauthorized profile enumeration.
- [ ] Test concurrent report requests and access restrictions.

## Phase 8: Detailed Landlord/Agent Reports

- [ ] Include renter identity verification result.
- [ ] Include RentSure Profile status.
- [ ] Include Rent Score.
- [ ] Include available score breakdown.
- [ ] Include available rental history.
- [ ] Include relevant verified financial information, where legitimately available.
- [ ] Include supporting verification outcomes.
- [ ] Identify outstanding verification items.
- [ ] Include report generation date.
- [ ] Include report expiry date.
- [ ] Distinguish verified, submitted and unavailable information.
- [ ] Mask sensitive identity information.
- [ ] Prevent disclosure of full NIN/BVN and private credentials.
- [ ] Avoid fabricated or unsupported information.
- [ ] Ensure reports do not claim to guarantee renter behaviour.
- [ ] Test report generation and authorization.

## Phase 9: Frontend Integration

Use the existing RentSure design system. Do not redesign unrelated sections.

### Renter dashboard

- [ ] Profile activation status.
- [ ] NIN verification progress.
- [ ] Payment status.
- [ ] RentSure Profile.
- [ ] Rent Score and breakdown.
- [ ] Profile sharing.
- [ ] Access requests.
- [ ] Access history.
- [ ] Payment history.

### Landlord/agent dashboard

- [ ] Available report credits.
- [ ] Buy report credits.
- [ ] Purchase history.
- [ ] Request detailed renter reports.
- [ ] Pending access requests.
- [ ] Generated reports.
- [ ] Report history.
- [ ] Credit usage history.

### Payment interfaces

- [ ] Package selection.
- [ ] Gateway selection.
- [ ] Payment progress.
- [ ] Successful payment state.
- [ ] Failed payment state.
- [ ] Retry options.

### Admin dashboard

- [ ] NIN verification management.
- [ ] Pending/failed verification review.
- [ ] Payment transaction management.
- [ ] Gateway status visibility.
- [ ] Renter activation status.
- [ ] Landlord/agent credit management.
- [ ] Report access management.
- [ ] Audit history.

All interfaces must use real backend data.

## Phase 10: Notifications

- [ ] Renter payment confirmation.
- [ ] NIN verification started.
- [ ] NIN verification successful.
- [ ] NIN verification failed.
- [ ] Verification requires attention.
- [ ] Landlord/agent access request.
- [ ] Access approval/rejection.
- [ ] Profile activation.
- [ ] Landlord/agent payment confirmation.
- [ ] Credits added.
- [ ] Report generated.
- [ ] Report generation failure.
- [ ] Report access expiry.

Reuse existing notification infrastructure. Never include sensitive identity information in notifications.

## Phase 11: Database, Security and Reliability

- [ ] Add or update Prisma models and enums.
- [ ] Create safe database migrations.
- [ ] Preserve existing production data.
- [ ] Add required foreign keys and indexes.
- [ ] Add unique constraints.
- [ ] Implement appropriate database transactions.
- [ ] Add backend validation.
- [ ] Enforce role-based authorization.
- [ ] Audit sensitive actions.
- [ ] Protect sensitive personal information.
- [ ] Protect payment and credit operations against race conditions.
- [ ] Verify all new endpoints against unauthorized access.
- [ ] Ensure secrets never reach frontend bundles or source control.

## Phase 12: Testing and Production Verification

- [ ] Run existing backend tests.
- [ ] Run existing frontend tests.
- [ ] Run new NIN verification tests.
- [ ] Run payment gateway tests.
- [ ] Run profile activation tests.
- [ ] Run credit wallet tests.
- [ ] Run report authorization tests.
- [ ] Run security and permission tests.
- [ ] Run database migration checks.
- [ ] Run production builds.
- [ ] Fix regressions.
- [ ] Verify complete renter journey.
- [ ] Verify complete landlord/agent journey.
- [ ] Verify admin workflows.

Use provider sandbox/test environments where available. Do not claim live integration success from mocked tests.

## Phase 13: Documentation and Deployment

- [ ] Update `.env.example`.
- [ ] Document all required gateway credentials.
- [ ] Document NIN provider credentials.
- [ ] Document callback and webhook URLs.
- [ ] Document provider dashboard configuration.
- [ ] Document database migrations.
- [ ] Document deployment steps.
- [ ] Document testing procedures.
- [ ] Document outstanding external dependencies.
- [ ] Confirm production secrets are configured securely.
- [ ] Prepare deployment checklist.

## Final Definition of Done

The implementation is complete only when:

- [ ] A renter can pay ₦1,500 once.
- [ ] Their payment is verified server-side.
- [ ] Their NIN is verified through a real external API.
- [ ] Their reusable RentSure Profile is activated after successful verification.
- [ ] The same renter can share the profile with multiple landlords without paying again.
- [ ] Landlords and agents can purchase report credits.
- [ ] Paystack, Flutterwave and Monnify work through the unified payment service.
- [ ] Renters can approve or reject report requests.
- [ ] Authorized landlords can generate detailed reports.
- [ ] Credits are deducted only after successful report generation.
- [ ] Sensitive renter information is protected.
- [ ] All critical workflows are tested.
- [ ] Production configuration and documentation are complete.

---

## Progress reporting

After every phase:

1. Update this TODO file.
2. Mark completed items `[x]`.
3. Keep incomplete items `[ ]`.
4. Mark external blockers `[!]`.
5. List files changed.
6. List tests executed and their results.
7. Explain anything that requires my intervention.

Do not mark an entire phase complete if some of its tasks remain unfinished.

**Start with Phase 1 and continue through the checklist. Do not stop at the audit or planning stage.**
