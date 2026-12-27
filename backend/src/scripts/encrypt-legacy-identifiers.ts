import { encryptSensitiveValue } from "../common/crypto/sensitive-data";
import { prisma } from "../prisma/client";

async function main() {
  if (process.env.ENCRYPT_LEGACY_IDENTIFIERS !== "true") {
    throw new Error("Set ENCRYPT_LEGACY_IDENTIFIERS=true to confirm the legacy identity migration");
  }

  const accounts = await prisma.publicAccount.findMany({
    where: { OR: [{ nin: { not: null } }, { bvn: { not: null } }] },
    select: { id: true, nin: true, bvn: true }
  });

  let migrated = 0;
  for (const account of accounts) {
    const nin = account.nin?.trim() || null;
    const bvn = account.bvn?.trim() || null;
    await prisma.publicAccount.update({
      where: { id: account.id },
      data: {
        ...(nin ? { ninEncrypted: encryptSensitiveValue(nin), ninLast4: nin.slice(-4) } : {}),
        ...(bvn ? { bvnEncrypted: encryptSensitiveValue(bvn), bvnLast4: bvn.slice(-4) } : {}),
        nin: null,
        bvn: null
      }
    });
    migrated += 1;
  }

  console.log(`Encrypted legacy identity values for ${migrated} account(s).`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Legacy identity encryption failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
