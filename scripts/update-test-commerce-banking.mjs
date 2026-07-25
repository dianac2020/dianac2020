import { PrismaClient } from "@prisma/client";
import fs from "node:fs";

const envFileArg = process.argv.find((argument) => argument.startsWith("--env-file="));

if (envFileArg) {
  const envFilePath = envFileArg.slice("--env-file=".length);
  const envFileContent = fs.readFileSync(envFilePath, "utf8");
  const databaseUrlMatch = envFileContent.match(
    /(?:^|\r?\n)DATABASE_URL=(?:"([^\r\n]+)"|([^\r\n]+))/,
  );
  const databaseUrl = (databaseUrlMatch?.[1] ?? databaseUrlMatch?.[2] ?? "").trim();

  if (!databaseUrl) {
    throw new Error(`No se pudo cargar DATABASE_URL desde ${envFilePath}`);
  }

  process.env.DATABASE_URL = databaseUrl;
}

const prisma = new PrismaClient();

const DEFAULT_TEST_EMAIL = "soportemototool2026@gmail.com";
const DEFAULT_TEST_REPRESENTATIVE = "Representante Pruebas Mototool";
const DEFAULT_TEST_BANK = "Davivienda";
const DEFAULT_TEST_ACCOUNT_TYPE = "AHORROS";
const DEFAULT_TEST_ACCOUNT_NUMBER = "1234567890";

const TARGET_COMMERCES = [
  {
    nit: "900888999-0",
    businessName: "Comercio Activado Historico S.A.S",
  },
  {
    nit: "900333444-5",
    businessName: "Comercio Aprobado S.A.S",
  },
];

async function main() {
  console.log("[update-test-commerce-banking] Iniciando actualización controlada...");

  const results = [];

  for (const target of TARGET_COMMERCES) {
    const existing = await prisma.commerce.findUnique({
      where: { nit: target.nit },
      select: {
        id: true,
        nit: true,
        businessName: true,
        legalRep: true,
        legalRepresentative: true,
        legalRepEmail: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountType: true,
      },
    });

    if (!existing) {
      results.push({
        nit: target.nit,
        status: "not_found",
      });
      continue;
    }

    const updated = await prisma.commerce.update({
      where: { nit: target.nit },
      data: {
        businessName: target.businessName,
        legalRep: DEFAULT_TEST_REPRESENTATIVE,
        legalRepresentative: DEFAULT_TEST_REPRESENTATIVE,
        legalRepEmail: DEFAULT_TEST_EMAIL,
        bankName: DEFAULT_TEST_BANK,
        bankAccountNumber: DEFAULT_TEST_ACCOUNT_NUMBER,
        bankAccountType: DEFAULT_TEST_ACCOUNT_TYPE,
      },
      select: {
        id: true,
        nit: true,
        businessName: true,
        legalRep: true,
        legalRepresentative: true,
        legalRepEmail: true,
        bankName: true,
        bankAccountNumber: true,
        bankAccountType: true,
      },
    });

    results.push({
      nit: target.nit,
      status: "updated",
      before: existing,
      after: updated,
    });
  }

  console.log(JSON.stringify(results, null, 2));
}

main()
  .catch((error) => {
    console.error("[update-test-commerce-banking] Error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
