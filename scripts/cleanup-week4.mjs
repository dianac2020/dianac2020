import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const commercesToDelete = [
  "Comercializadora pruebas 1",
  "Comercializadora pruebas 2",
  "Comercializadora pruebas 3",
  "Comercializadora pruebas 5",
  "Comercializadora de Tecnología S.A.S.",
];

const userNamesToDelete = ["Pruebas Diana 6", "Pruebas Diana 7"];

const officialInternalEmails = [
  "diego.direccion@appmototool.com",
  "paola.comercial@appmototool.com",
  "andrea.legal@appmototool.com",
];

function mustConfirm() {
  return process.env.CONFIRM === "1";
}

async function main() {
  const commerceMatches = await prisma.commerce.findMany({
    where: { businessName: { in: commercesToDelete } },
    select: { id: true, nit: true, businessName: true, createdAt: true },
    orderBy: [{ businessName: "asc" }],
  });

  const commerceIds = commerceMatches.map((c) => c.id);

  const usersAttachedToCommerces = commerceIds.length
    ? await prisma.user.findMany({
        where: { commerceId: { in: commerceIds } },
        select: { id: true, name: true, email: true, role: true, commerceId: true },
        orderBy: [{ name: "asc" }],
      })
    : [];

  const userMatches = await prisma.user.findMany({
    where: {
      name: { in: userNamesToDelete },
      email: { notIn: officialInternalEmails },
    },
    select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    orderBy: [{ name: "asc" }],
  });

  console.log("[cleanup-week4] Previsualización (sin borrar):");
  console.log("  Comercios encontrados:", commerceMatches.length);
  for (const commerce of commerceMatches) {
    console.log("   -", {
      id: commerce.id,
      nit: commerce.nit,
      businessName: commerce.businessName,
      createdAt: commerce.createdAt,
    });
  }

  console.log("  Usuarios asociados a esos comercios:", usersAttachedToCommerces.length);
  for (const user of usersAttachedToCommerces) {
    console.log("   -", { id: user.id, name: user.name, email: user.email, role: user.role, commerceId: user.commerceId });
  }

  console.log("  Usuarios encontrados para borrar (por nombre):", userMatches.length);
  for (const user of userMatches) {
    console.log("   -", {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
      createdAt: user.createdAt,
    });
  }

  if (!mustConfirm()) {
    console.log('[cleanup-week4] No se ejecutó borrado. Para confirmar, ejecute con CONFIRM="1".');
    return;
  }

  const userIdsToDelete = userMatches.map((u) => u.id);

  const result = await prisma.$transaction(async (tx) => {
    const detachedUsers = commerceIds.length
      ? await tx.user.updateMany({
          where: { commerceId: { in: commerceIds } },
          data: { commerceId: null },
        })
      : { count: 0 };

    const deletedCommerces = commerceIds.length
      ? await tx.commerce.deleteMany({
          where: { id: { in: commerceIds } },
        })
      : { count: 0 };

    const deletedUsers = userIdsToDelete.length
      ? await tx.user.deleteMany({
          where: { id: { in: userIdsToDelete } },
        })
      : { count: 0 };

    return { detachedUsers, deletedCommerces, deletedUsers };
  });

  console.log("[cleanup-week4] Borrado completado:", {
    detachedUsers: result.detachedUsers.count,
    deletedCommerces: result.deletedCommerces.count,
    deletedUsers: result.deletedUsers.count,
  });
}

main()
  .catch((error) => {
    console.error("[cleanup-week4] Error");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
