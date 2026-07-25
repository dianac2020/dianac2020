import fs from "node:fs";
import { execFileSync } from "node:child_process";

const sqlFilePath = process.argv[2];
const envFilePath = process.argv[3] ?? ".vercel-production-runtime.env";

if (!sqlFilePath) {
  throw new Error("Debe indicar la ruta del archivo SQL a ejecutar.");
}

const envFileContent = fs.readFileSync(envFilePath, "utf8");
const databaseUrlMatch = envFileContent.match(
  /(?:^|\r?\n)DATABASE_URL=(?:"([^\r\n]+)"|([^\r\n]+))/,
);
const databaseUrl = (databaseUrlMatch?.[1] ?? databaseUrlMatch?.[2] ?? "").trim();

if (!databaseUrl) {
  throw new Error(`No se pudo cargar DATABASE_URL desde ${envFilePath}`);
}

console.log(`[run-prod-sql] Ejecutando ${sqlFilePath} contra el entorno remoto...`);

execFileSync(
  "npx",
  ["prisma", "db", "execute", "--schema=prisma/schema.prod.prisma", `--file=${sqlFilePath}`],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
    },
    shell: true,
  },
);
