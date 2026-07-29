﻿﻿﻿﻿﻿﻿﻿﻿import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const internalUsers = [
  {
    role: "ADMIN",
    name: "Diego Andrés",
    email: "diego.direccion@appmototool.com",
  },
  {
    role: "ASESOR_COMERCIAL",
    name: "Paola",
    email: "paola.comercial@appmototool.com",
    canCreateAdvisors: true,
    codigoAsesor: "ASE-8122BF82",
    cedula: "1014234567",
  },
  {
    role: "ALIADO_AVANTI",
    name: "Visitas Alcanos",
    email: "visitas.alcanos@appmototool.com",
  },
  {
    role: "OFICIAL_CUMPLIMIENTO",
    name: "Andrea",
    email: "andrea.legal@appmototool.com",
  },
  {
    role: "GESTOR_FINANCIERO",
    name: "Operaciones MF",
    email: "operaciones.mf@appmototool.com",
  },
];

const commerceDemo = {
  nit: "900888999-0",
  businessName: "Comercio Activado Historico S.A.S",
  legalRep: "Maria Camila Soto",
  businessLine: "Tecnologia",
  redescuentoPct: 0.05,
  status: "ACTIVE",
  onboardingStep: "COMPLETED",
  commerceCode: "COM-010",
  complianceDecision: "APPROVED",
  avantiStatus: "APPROVED",
};

const commerceDemoUser = {
  role: "COMERCIO",
  name: "Comercio Prueba",
  email: "comercio.prueba@appmototool.com",
};

const defaultPassword =
  (process.env.INTERNAL_USERS_DEFAULT_PASSWORD || "Appmototool2026!").trim() || "Appmototool2026!";
const shouldResetPassword = process.env.INTERNAL_USERS_FORCE_DEFAULT_PASSWORD !== "false";
const enforceExclusiveInternalUsers = process.env.INTERNAL_USERS_ENFORCE_EXCLUSIVE !== "false";

async function upsertInternalUser(user, passwordHash) {
  const existingByEmail = await prisma.user.findUnique({
    where: { email: user.email },
    select: { id: true },
  });

  if (existingByEmail) {
    await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        name: user.name,
        role: user.role,
        active: true,
        canCreateAdvisors: Boolean(user.canCreateAdvisors),
        codigoAsesor: user.codigoAsesor ?? null,
        cedula: user.cedula ?? null,
        ...(shouldResetPassword ? { password: passwordHash } : {}),
      },
    });
    return { email: user.email, action: "updated_by_email" };
  }

  const existingByRole = await prisma.user.findFirst({
    where: { role: user.role },
    select: { id: true },
  });

  if (existingByRole) {
    await prisma.user.update({
      where: { id: existingByRole.id },
      data: {
        name: user.name,
        email: user.email,
        role: user.role,
        active: true,
        canCreateAdvisors: Boolean(user.canCreateAdvisors),
        codigoAsesor: user.codigoAsesor ?? null,
        cedula: user.cedula ?? null,
        ...(shouldResetPassword ? { password: passwordHash } : {}),
      },
    });
    return { email: user.email, action: "updated_by_role" };
  }

  await prisma.user.create({
    data: {
      name: user.name,
      email: user.email,
      role: user.role,
      password: passwordHash,
      active: true,
      canCreateAdvisors: Boolean(user.canCreateAdvisors),
      codigoAsesor: user.codigoAsesor ?? null,
      cedula: user.cedula ?? null,
    },
  });

  return { email: user.email, action: "created" };
}

async function upsertCommerceDemoUser(passwordHash) {
  const commerce = await prisma.commerce.upsert({
    where: { nit: commerceDemo.nit },
    update: {
      businessName: commerceDemo.businessName,
      legalRep: commerceDemo.legalRep,
      businessLine: commerceDemo.businessLine,
      redescuentoPct: commerceDemo.redescuentoPct,
      status: commerceDemo.status,
      onboardingStep: commerceDemo.onboardingStep,
      commerceCode: commerceDemo.commerceCode,
      complianceDecision: commerceDemo.complianceDecision,
      avantiStatus: commerceDemo.avantiStatus,
      activatedAt: new Date(),
    },
    create: {
      nit: commerceDemo.nit,
      businessName: commerceDemo.businessName,
      legalRep: commerceDemo.legalRep,
      businessLine: commerceDemo.businessLine,
      redescuentoPct: commerceDemo.redescuentoPct,
      status: commerceDemo.status,
      onboardingStep: commerceDemo.onboardingStep,
      commerceCode: commerceDemo.commerceCode,
      complianceDecision: commerceDemo.complianceDecision,
      complianceReviewedAt: new Date(),
      avantiVerifiedLocal: true,
      avantiVerifiedRep: true,
      avantiVerifiedExperience: true,
      avantiNotes: "Bootstrap demo commerce",
      avantiStatus: commerceDemo.avantiStatus,
      activatedAt: new Date(),
    },
    select: { id: true },
  });

  const existingByEmail = await prisma.user.findUnique({
    where: { email: commerceDemoUser.email },
    select: { id: true },
  });

  if (existingByEmail) {
    await prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        name: commerceDemoUser.name,
        role: commerceDemoUser.role,
        active: true,
        commerceId: commerce.id,
        ...(shouldResetPassword ? { password: passwordHash } : {}),
      },
    });
    return { email: commerceDemoUser.email, action: "updated_by_email", commerceId: commerce.id };
  }

  await prisma.user.create({
    data: {
      name: commerceDemoUser.name,
      email: commerceDemoUser.email,
      role: commerceDemoUser.role,
      password: passwordHash,
      active: true,
      commerceId: commerce.id,
    },
  });

  return { email: commerceDemoUser.email, action: "created", commerceId: commerce.id };
}

async function main() {
  const passwordHash = await hash(defaultPassword, 10);
  const results = [];

  for (const user of internalUsers) {
    const result = await upsertInternalUser(user, passwordHash);
    results.push(result);
  }

  const commerceDemoResult = await upsertCommerceDemoUser(passwordHash);
  results.push(commerceDemoResult);

  let cleanup = null;
  if (enforceExclusiveInternalUsers) {
    const allowedEmails = internalUsers.map((user) => user.email);
    const internalRoles = [
      ...new Set(
        [...internalUsers.map((user) => user.role), "GESTOR_VANTI"].filter((role) => role !== "OPERADOR"),
      ),
    ];
    const deleted = await prisma.user.deleteMany({
      where: {
        role: { in: internalRoles },
        email: { notIn: allowedEmails },
      },
    });
    cleanup = { deletedCount: deleted.count };
  }

  console.log("[bootstrap-internal-users] Usuarios internos sincronizados:", {
    resetPassword: shouldResetPassword,
    users: results,
    cleanup,
  });
}

main()
  .catch((error) => {
    console.error("[bootstrap-internal-users] Error al sincronizar usuarios internos.");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

