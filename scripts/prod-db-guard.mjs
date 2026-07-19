import { execSync } from "node:child_process";

const schemaPath = "prisma/schema.prod.prisma";
const databaseUrl = process.env.DATABASE_URL;
const vercelEnv = process.env.VERCEL_ENV ?? "local";

if (!databaseUrl) {
  console.log("[prod-db-guard] DATABASE_URL no está definida. Se omite la validación.");
  process.exit(0);
}

let diffOutput = "";

try {
  diffOutput = execSync(
    `npx prisma migrate diff --from-url "${databaseUrl}" --to-schema-datamodel ${schemaPath} --script`,
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
} catch (error) {
  const stderr = error?.stderr?.toString?.() ?? "";
  const stdout = error?.stdout?.toString?.() ?? "";
  console.error("[prod-db-guard] No se pudo comparar el schema productivo con la base remota.");
  console.error(stderr || stdout || String(error));
  process.exit(1);
}

const normalizedDiff = diffOutput.trim();

if (!normalizedDiff) {
  console.log("[prod-db-guard] Sin diferencias de schema detectadas.");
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

const destructivePatterns = [
  /drop\s+table/i,
  /drop\s+column/i,
  /truncate\s+table/i,
  /delete\s+from/i,
  /alter\s+table[\s\S]*drop\s+constraint/i,
  /set\s+not\s+null/i,
];

const hasDestructiveChanges = destructivePatterns.some((pattern) => pattern.test(sanitizedDiff));

console.warn("[prod-db-guard] Alerta: se detectaron cambios de base de datos para este despliegue.");

if (hasDestructiveChanges) {
  console.error("[prod-db-guard] Bloqueado: el diff contiene operaciones potencialmente destructivas.");
  console.error("[prod-db-guard] Revise el diff antes de subir a producción y aplique una migración segura/manual.");
  console.error(normalizedDiff);
  process.exit(1);
}

if (vercelEnv === "production") {
  console.warn("[prod-db-guard] El diff no parece destructivo, pero toca estructura de base de datos en producción.");
  console.warn("[prod-db-guard] Verifique respaldo, plan de reversa y ventana de despliegue antes de continuar.");
}

console.log("[prod-db-guard] Validación completada. Se permite continuar con prisma db push.");
