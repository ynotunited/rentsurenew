import type { Prisma } from "@prisma/client";
import { prisma } from "../../prisma/client";
import { AppError } from "../../common/errors/AppError";
import { buildRentScoreSnapshot } from "../rent-score/rent-score.service";
import { notifyUser } from "../notifications/notifications.service";

type DbClient = Prisma.TransactionClient | typeof prisma;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function displayName(account: { firstName: string; lastName: string; organizationName: string | null }) {
  return account.organizationName?.trim() || `${account.firstName} ${account.lastName}`.trim() || "RentSure member";
}

async function ensureRequester(publicAccountId: string, db: DbClient = prisma) {
  const account = await db.publicAccount.findUnique({ where: { id: publicAccountId }, select: { id: true, accountType: true, status: true, firstName: true, lastName: true, organizationName: true } });
  if (!account || account.status !== "ACTIVE" || (account.accountType !== "LANDLORD" && account.accountType !== "AGENT")) {
    throw new AppError("Active landlord or agent account required", 403, "FORBIDDEN");
  }
  return account;
}

async function ensureRenter(publicAccountId: string, db: DbClient = prisma) {
  const account = await db.publicAccount.findUnique({ where: { id: publicAccountId }, select: { id: true, accountType: true, status: true } });
  if (!account || account.accountType !== "RENTER" || account.status !== "ACTIVE") {
    throw new AppError("Active renter account required", 403, "FORBIDDEN");
  }
  return account;
}

async function expireApprovedRequests(where: Prisma.RenterProfileAccessRequestWhereInput) {
  const now = new Date();
  const expired = await prisma.renterProfileAccessRequest.findMany({ where: { ...where, status: "APPROVED", expiresAt: { lte: now } }, select: { id: true } });
  if (!expired.length) return;
  await prisma.$transaction(async (tx) => {
    for (const item of expired) {
      const updated = await tx.renterProfileAccessRequest.updateMany({ where: { id: item.id, status: "APPROVED", expiresAt: { lte: now } }, data: { status: "EXPIRED" } });
      if (updated.count) await tx.renterProfileAccessEvent.create({ data: { requestId: item.id, eventType: "EXPIRED" } });
    }
  });
}

export async function requestRenterProfileAccess(input: { requesterAccountId: string; renterEmail: string; reason: string }) {
  const requester = await ensureRequester(input.requesterAccountId);
  const renterEmail = normalizeEmail(input.renterEmail);
  const renter = await prisma.publicAccount.findUnique({ where: { email: renterEmail }, select: { id: true, accountType: true, status: true } });

  // Keep account existence private. The same response is returned if no active renter matches.
  if (!renter || renter.accountType !== "RENTER" || renter.status !== "ACTIVE") return { submitted: true };
  if (renter.id === requester.id) throw new AppError("You cannot request access to your own profile", 400, "VALIDATION_ERROR");

  const request = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`profile-access:${renter.id}:${requester.id}`}, 0))`;
    const open = await tx.renterProfileAccessRequest.findFirst({ where: { renterAccountId: renter.id, requesterAccountId: requester.id, status: "REQUESTED" } });
    if (open) return { id: open.id, created: false };
    const created = await tx.renterProfileAccessRequest.create({ data: { renterAccountId: renter.id, requesterAccountId: requester.id, reason: input.reason.trim() } });
    await tx.renterProfileAccessEvent.create({ data: { requestId: created.id, actorAccountId: requester.id, eventType: "REQUESTED" } });
    return { id: created.id, created: true };
  });

  if (request.created) {
    await notifyUser({ recipientAccountId: renter.id, event: "STAKEHOLDER_UPDATE", eventKey: `profile-access-request:${request.id}:requested`,
      title: "RentSure profile access requested", message: `${displayName(requester)} requested access to your RentSure profile. Review the request before any profile information is shared.`,
      actionUrl: "/account/renter/profile?tab=access", relatedEntityType: "RENTER_PROFILE_ACCESS_REQUEST", relatedEntityId: request.id });
  }
  return { submitted: true };
}

export async function listRenterProfileAccessRequests(renterAccountId: string) {
  await ensureRenter(renterAccountId);
  await expireApprovedRequests({ renterAccountId });
  const requests = await prisma.renterProfileAccessRequest.findMany({ where: { renterAccountId }, include: { requester: { select: { id: true, accountType: true, firstName: true, lastName: true, organizationName: true, email: true } }, events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, eventType: true, createdAt: true } } }, orderBy: [{ requestedAt: "desc" }, { id: "desc" }], take: 100 });
  return { items: requests.map((request) => ({ id: request.id, reason: request.reason, status: request.status, requestedAt: request.requestedAt, respondedAt: request.respondedAt, expiresAt: request.expiresAt, revokedAt: request.revokedAt, requester: { id: request.requester.id, type: request.requester.accountType, name: displayName(request.requester), email: request.requester.email }, events: request.events })) };
}

export async function listRequesterProfileAccess(requesterAccountId: string) {
  await ensureRequester(requesterAccountId);
  await expireApprovedRequests({ requesterAccountId });
  const requests = await prisma.renterProfileAccessRequest.findMany({ where: { requesterAccountId }, include: { renter: { select: { id: true, firstName: true, lastName: true, organizationName: true } } }, orderBy: [{ requestedAt: "desc" }, { id: "desc" }], take: 100 });
  return { items: requests.map((request) => ({ id: request.id, reason: request.reason, status: request.status, requestedAt: request.requestedAt, respondedAt: request.respondedAt, expiresAt: request.expiresAt, lastAccessedAt: request.lastAccessedAt, renter: { id: request.renter.id, name: displayName(request.renter) } })) };
}

export async function respondToRenterProfileAccess(input: { renterAccountId: string; requestId: string; action: "APPROVE" | "REJECT" }) {
  await ensureRenter(input.renterAccountId);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RenterProfileAccessRequest" WHERE "id" = ${input.requestId} FOR UPDATE`;
    const request = await tx.renterProfileAccessRequest.findFirst({ where: { id: input.requestId, renterAccountId: input.renterAccountId }, include: { requester: { select: { id: true, firstName: true, lastName: true, organizationName: true } } } });
    if (!request) throw new AppError("Profile access request not found", 404, "NOT_FOUND");
    if (request.status !== "REQUESTED") throw new AppError("This profile access request has already been answered", 409, "REQUEST_ALREADY_RESOLVED");
    const now = new Date();
    const status = input.action === "APPROVE" ? "APPROVED" : "REJECTED";
    const expiresAt = input.action === "APPROVE" ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) : null;
    await tx.renterProfileAccessRequest.update({ where: { id: request.id }, data: { status, respondedAt: now, expiresAt } });
    await tx.renterProfileAccessEvent.create({ data: { requestId: request.id, actorAccountId: input.renterAccountId, eventType: input.action === "APPROVE" ? "APPROVED" : "REJECTED" } });
    return { requesterAccountId: request.requesterAccountId, requesterName: displayName(request.requester), status, id: request.id };
  });
  await notifyUser({ recipientAccountId: result.requesterAccountId, event: "STAKEHOLDER_UPDATE", eventKey: `profile-access-request:${result.id}:${result.status.toLowerCase()}`,
    title: result.status === "APPROVED" ? "RentSure profile access approved" : "RentSure profile access declined",
    message: result.status === "APPROVED" ? "The renter approved your request. You can view the shared profile for 30 days." : "The renter declined your profile access request.",
    actionUrl: "/account/profile?tab=access", relatedEntityType: "RENTER_PROFILE_ACCESS_REQUEST", relatedEntityId: result.id });
  return { status: result.status, expiresInDays: result.status === "APPROVED" ? 30 : null };
}

export async function revokeRenterProfileAccess(input: { renterAccountId: string; requestId: string }) {
  await ensureRenter(input.renterAccountId);
  await expireApprovedRequests({ renterAccountId: input.renterAccountId, id: input.requestId });
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RenterProfileAccessRequest" WHERE "id" = ${input.requestId} FOR UPDATE`;
    const request = await tx.renterProfileAccessRequest.findFirst({ where: { id: input.requestId, renterAccountId: input.renterAccountId }, include: { requester: { select: { id: true } } } });
    if (!request) throw new AppError("Profile access request not found", 404, "NOT_FOUND");
    if (request.status !== "APPROVED") throw new AppError("Only approved profile access can be revoked", 409, "ACCESS_NOT_ACTIVE");
    await tx.renterProfileAccessRequest.update({ where: { id: request.id }, data: { status: "REVOKED", revokedAt: new Date() } });
    await tx.renterProfileAccessEvent.create({ data: { requestId: request.id, actorAccountId: input.renterAccountId, eventType: "REVOKED" } });
    return { id: request.id, requesterAccountId: request.requesterAccountId };
  });
  await notifyUser({ recipientAccountId: result.requesterAccountId, event: "STAKEHOLDER_UPDATE", eventKey: `profile-access-request:${result.id}:revoked`,
    title: "RentSure profile access revoked", message: "The renter revoked your access to their profile. You can no longer open it in RentSure.",
    actionUrl: "/account/profile?tab=access", relatedEntityType: "RENTER_PROFILE_ACCESS_REQUEST", relatedEntityId: result.id });
  return { status: "REVOKED" as const };
}

export async function getRenterProfileForRequester(input: { requesterAccountId: string; requestId: string }) {
  await ensureRequester(input.requesterAccountId);
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "RenterProfileAccessRequest" WHERE "id" = ${input.requestId} FOR UPDATE`;
    const request = await tx.renterProfileAccessRequest.findFirst({ where: { id: input.requestId, requesterAccountId: input.requesterAccountId }, select: { id: true, renterAccountId: true, status: true, expiresAt: true } });
    if (!request) throw new AppError("Profile access not found", 404, "NOT_FOUND");
    if (request.status !== "APPROVED" || !request.expiresAt || request.expiresAt <= new Date()) {
      if (request.status === "APPROVED" && request.expiresAt && request.expiresAt <= new Date()) {
        await tx.renterProfileAccessRequest.update({ where: { id: request.id }, data: { status: "EXPIRED" } });
        await tx.renterProfileAccessEvent.create({ data: { requestId: request.id, eventType: "EXPIRED" } });
      }
      return { denied: true as const };
    }
    const renter = await tx.publicAccount.findFirst({ where: { id: request.renterAccountId, accountType: "RENTER", status: "ACTIVE" }, select: { id: true, firstName: true, lastName: true, organizationName: true, email: true, phone: true, city: true, state: true, address: true, employmentType: true, employmentYears: true, residenceMoveCount5y: true, identityReviewStatus: true, identityVerificationType: true, ninVerifiedAt: true, bvnVerifiedAt: true, updatedAt: true } });
    if (!renter) throw new AppError("Renter profile not found", 404, "RENTER_NOT_FOUND");
    const [score, linkedCases] = await Promise.all([
      buildRentScoreSnapshot(renter.id, tx),
      tx.proposedRenter.findMany({ where: { renterAccountId: renter.id }, select: { id: true, status: true, decision: true, property: { select: { name: true, city: true, state: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50 })
    ]);
    await tx.renterProfileAccessRequest.update({ where: { id: request.id }, data: { lastAccessedAt: new Date() } });
    await tx.renterProfileAccessEvent.create({ data: { requestId: request.id, actorAccountId: input.requesterAccountId, eventType: "ACCESSED" } });
    return { denied: false as const, report: { generatedAt: new Date(), expiresAt: request.expiresAt, renter: { id: renter.id, name: displayName(renter), email: renter.email, phone: renter.phone, city: renter.city, state: renter.state, address: renter.address, employmentType: renter.employmentType, employmentYears: renter.employmentYears, residenceMoveCount5y: renter.residenceMoveCount5y, identity: { status: renter.identityReviewStatus, verificationType: renter.identityVerificationType, verifiedAt: renter.ninVerifiedAt ?? renter.bvnVerifiedAt }, updatedAt: renter.updatedAt }, rentScore: { summary: score.summary, breakdown: score.breakdown }, rentalActivity: linkedCases.map((item) => ({ id: item.id, status: item.status, decision: item.decision, property: item.property })) } };
  });
  if (result.denied) throw new AppError("The renter has not approved this request or access has expired", 403, "PROFILE_ACCESS_DENIED");
  return result.report;
}
