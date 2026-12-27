import bcrypt from "bcryptjs";
import { env } from "../config/env";
import { prisma } from "../prisma/client";

const demoAccounts = {
  renter: {
    email: "renter.demo@rentsure.local",
    password: "RentSureRenter2026"
  },
  admin: {
    email: "admin.demo@rentsure.local",
    password: "RentSureAdmin2026"
  }
};

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo accounts cannot be seeded in production");
  }
  if (!env.SEED_DEMO_DATA) {
    throw new Error("Set SEED_DEMO_DATA=true in backend/.env before seeding demo accounts");
  }

  const databaseHost = new URL(env.DATABASE_URL).hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!["localhost", "127.0.0.1", "::1"].includes(databaseHost)) {
    throw new Error("Demo accounts can only be seeded into a local PostgreSQL database");
  }

  const [renterPasswordHash, adminPasswordHash] = await Promise.all([
    bcrypt.hash(demoAccounts.renter.password, 12),
    bcrypt.hash(demoAccounts.admin.password, 12)
  ]);
  const now = new Date();

  await prisma.publicAccount.upsert({
    where: { email: demoAccounts.renter.email },
    create: {
      accountType: "RENTER",
      entityType: "INDIVIDUAL",
      firstName: "Demo",
      lastName: "Renter",
      email: demoAccounts.renter.email,
      passwordHash: renterPasswordHash,
      phone: "09000000001",
      state: "Lagos",
      city: "Ikeja",
      address: "1 Demo Street, Ikeja, Lagos",
      status: "ACTIVE",
      emailVerifiedAt: now,
      acceptedTermsAt: now,
      acceptedTermsVersion: "local-demo",
      identityReviewStatus: "NOT_SUBMITTED"
    },
    update: {
      passwordHash: renterPasswordHash,
      status: "ACTIVE",
      emailVerifiedAt: now,
      acceptedTermsAt: now,
      acceptedTermsVersion: "local-demo",
      identityVerificationType: null,
      identitySubmittedAt: null,
      identityReviewStatus: "NOT_SUBMITTED",
      identityReviewedAt: null,
      identityReviewedByUserId: null,
      identityReviewComment: null,
      nin: null,
      ninVerifiedAt: null,
      bvn: null,
      bvnVerifiedAt: null
    }
  });

  await prisma.user.upsert({
    where: { email: demoAccounts.admin.email },
    create: {
      fullName: "RentSure Demo Admin",
      email: demoAccounts.admin.email,
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      adminRole: "SUPER_ADMIN",
      status: "ACTIVE"
    },
    update: {
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      adminRole: "SUPER_ADMIN",
      status: "ACTIVE"
    }
  });

  console.log("Local demo accounts are ready:");
  console.log(`Renter: ${demoAccounts.renter.email} / ${demoAccounts.renter.password}`);
  console.log(`Admin:  ${demoAccounts.admin.email} / ${demoAccounts.admin.password}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Demo account seeding failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
