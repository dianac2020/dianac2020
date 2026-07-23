import { execSync } from "node:child_process";

const schemaPath = "prisma/schema.prod.prisma";
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.log("[safe-prod-db-push] DATABASE_URL no está definida. Se omite prisma db push.");
  process.exit(0);
}

function getSchemaDiff() {
  try {
    return execSync(
      `npx prisma migrate diff --from-url "${databaseUrl}" --to-schema-datamodel ${schemaPath} --script`,
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (error) {
    const stderr = error?.stderr?.toString?.() ?? "";
    const stdout = error?.stdout?.toString?.() ?? "";
    console.error("[safe-prod-db-push] No se pudo comparar el schema productivo con la base remota.");
    console.error(stderr || stdout || String(error));
    process.exit(1);
  }
}

const normalizedDiff = getSchemaDiff().trim();

if (!normalizedDiff) {
  console.log("[safe-prod-db-push] Sin diferencias de schema. No se requiere prisma db push.");
  process.exit(0);
}

const sanitizedDiff = normalizedDiff
  .replace(/--[^\n]*\n/g, "\n")
  .replace(/ALTER TABLE "Sale" DROP CONSTRAINT "Sale_productId_fkey";?/gi, "")
  .replace(
    /ALTER TABLE "Sale" ADD CONSTRAINT "Sale_productId_fkey" FOREIGN KEY \("productId"\) REFERENCES "Product"\("id"\) ON DELETE SET NULL ON UPDATE CASCADE;?/gi,
    "",
  )
  .trim();

const operationCodeUniqueOnly = sanitizedDiff
  .replace(/CREATE UNIQUE INDEX "[^"]+" ON "Sale"\("operationCode"\);?/gi, "")
  .replace(
    /ALTER TABLE "Sale" ADD CONSTRAINT "[^"]+" UNIQUE \("operationCode"\);?/gi,
    "",
  )
  .replace(/\s+/g, "");

if (!operationCodeUniqueOnly) {
  console.warn(
    "[safe-prod-db-push] Se omite prisma db push porque el único cambio pendiente es el índice único de Sale.operationCode.",
  );
  console.warn(
    "[safe-prod-db-push] Este endurecimiento de base de datos debe aplicarse manualmente en una ventana controlada.",
  );
  process.exit(0);
}

console.warn("[safe-prod-db-push] Se detectaron cambios adicionales de schema. Ejecutando prisma db push.");

try {
  execSync(`npx prisma db push --schema=${schemaPath} --accept-data-loss`, {
    encoding: "utf8",
    stdio: "inherit",
  });
} catch (error) {
  process.exit(error?.status ?? 1);
}
