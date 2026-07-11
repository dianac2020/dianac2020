import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { CommerceSalesPanel } from "@/components/sales/commerce-sales-panel";
import { AdminSalesOverview } from "@/components/sales/admin-sales-overview";

export default async function SalesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "COMERCIO", "OPERADOR"].includes(user.role)) {
    redirect("/overview");
  }

  if (user.role === "COMERCIO") {
    if (!user.commerceId) {
      redirect("/login");
    }

    const [products, commerce, sales] = await Promise.all([
      prisma.product.findMany({
        orderBy: { name: "asc" },
      }),
      prisma.commerce.findUnique({
        where: { id: user.commerceId },
        select: {
          id: true,
          businessName: true,
        },
      }),
      prisma.sale.findMany({
        where: { commerceId: user.commerceId },
        include: {
          client: {
            select: {
              fullName: true,
              cc: true,
            },
          },
          product: {
            select: {
              name: true,
            },
          },
          evidences: {
            select: {
              id: true,
              type: true,
              url: true,
              gpsLat: true,
              gpsLong: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    if (!commerce) {
      redirect("/login");
    }

    return (
      <CommerceSalesPanel
        commerceName={commerce.businessName}
        commerceId={commerce.id}
        products={products.map((product) => ({
          id: product.id,
          name: product.name,
          requiresSerial: product.requiresSerial,
        }))}
        sales={sales.map((sale) => ({
          id: sale.id,
          createdAt: sale.createdAt.toISOString(),
          saleValue: Number(sale.saleValue),
          installments: sale.installments,
          serial: sale.serial,
          client: sale.client,
          product: sale.product,
          evidences: sale.evidences.map((evidence) => ({
            ...evidence,
            gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
            gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
          })),
        }))}
      />
    );
  }

  const sales = await prisma.sale.findMany({
    include: {
      commerce: {
        select: {
          businessName: true,
          nit: true,
        },
      },
      client: {
        select: {
          fullName: true,
          cc: true,
        },
      },
      product: {
        select: {
          name: true,
        },
      },
      evidences: {
        select: {
          id: true,
          type: true,
          url: true,
          gpsLat: true,
          gpsLong: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AdminSalesOverview
      viewerRole={user.role}
      sales={sales.map((sale) => ({
        id: sale.id,
        createdAt: sale.createdAt.toISOString(),
        saleValue: Number(sale.saleValue),
        installments: sale.installments,
        serial: sale.serial,
        commerce: sale.commerce,
        client: sale.client,
        product: sale.product,
        evidences: sale.evidences.map((evidence) => ({
          ...evidence,
          gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
          gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
        })),
      }))}
    />
  );
}
