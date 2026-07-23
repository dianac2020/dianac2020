import fs from "node:fs";
import { PrismaClient } from "@prisma/client";

const envPath = process.argv[2];

if (!envPath) {
  console.error("Usage: node scripts/check-operation-code-duplicates.mjs <env-file>");
  process.exit(1);
}

for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  if (!line || line.trim().startsWith("#") || !line.includes("=")) {
    continue;
  }
  const separatorIndex = line.indexOf("=");
  const key = line.slice(0, separatorIndex);
  let value = line.slice(separatorIndex + 1);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  process.env[key] = value;
}

const prisma = new PrismaClient();

try {
  const duplicateRows = await prisma.$queryRawUnsafe(
    'SELECT "operationCode", COUNT(*)::int AS count FROM "Sale" WHERE "operationCode" IS NOT NULL GROUP BY 1 HAVING COUNT(*) > 1 ORDER BY COUNT(*) DESC, 1 LIMIT 20',
  );
  const totalRows = await prisma.$queryRawUnsafe(
    'SELECT COUNT(*)::int AS count FROM "Sale" WHERE "operationCode" IS NOT NULL',
  );
  console.log(
    JSON.stringify(
      {
        duplicateRows,
        totalWithCode: totalRows[0]?.count ?? 0,
      },
      null,
      2,
    ),
  );
} finally {
  await prisma.$disconnect();
}
