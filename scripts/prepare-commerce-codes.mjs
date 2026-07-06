import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function extractSequence(code) {
  if (!code) return null;
  const match = /^COM-(\d+)$/.exec(code.trim());
  if (!match) return null;
  return Number(match[1]);
}

function formatCommerceCode(sequence) {
  return `COM-${String(sequence).padStart(3, "0")}`;
}

async function main() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "Commerce"
    ADD COLUMN IF NOT EXISTS "commerceCode" TEXT;
  `);

  const commerces = await prisma.$queryRawUnsafe(`
    SELECT "id", "commerceCode", "createdAt"
    FROM "Commerce"
    ORDER BY "createdAt" ASC, "id" ASC;
  `);

  const codeCounts = new Map();
  let maxSequence = 0;

  for (const commerce of commerces) {
    const normalizedCode = typeof commerce.commerceCode === "string" ? commerce.commerceCode.trim() : "";
    if (normalizedCode) {
      codeCounts.set(normalizedCode, (codeCounts.get(normalizedCode) ?? 0) + 1);
    }

    const sequence = extractSequence(normalizedCode);
    if (sequence !== null) {
      if (sequence > maxSequence) {
        maxSequence = sequence;
      }
    }
  }

  const usedCodes = new Set();
  const preservedDuplicateCodes = new Set();
  const updates = [];

  for (const commerce of commerces) {
    const normalizedCode = typeof commerce.commerceCode === "string" ? commerce.commerceCode.trim() : "";
    const count = normalizedCode ? (codeCounts.get(normalizedCode) ?? 0) : 0;

    if (normalizedCode) {
      if (count === 1) {
        usedCodes.add(normalizedCode);
        continue;
      }

      if (!preservedDuplicateCodes.has(normalizedCode)) {
        preservedDuplicateCodes.add(normalizedCode);
        usedCodes.add(normalizedCode);
        continue;
      }
    }

    maxSequence += 1;
    let nextCode = formatCommerceCode(maxSequence);
    while (usedCodes.has(nextCode)) {
      maxSequence += 1;
      nextCode = formatCommerceCode(maxSequence);
    }

    usedCodes.add(nextCode);
    updates.push({ id: commerce.id, commerceCode: nextCode });
  }

  for (const update of updates) {
    await prisma.$executeRawUnsafe(
      `UPDATE "Commerce" SET "commerceCode" = $1 WHERE "id" = $2`,
      update.commerceCode,
      update.id,
    );
  }

  console.log("[prepare-commerce-codes] Resultado:", {
    total: commerces.length,
    updated: updates.length,
  });
}

main()
  .catch((error) => {
    console.error("[prepare-commerce-codes] Error preparando los codigos de comercio.");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
