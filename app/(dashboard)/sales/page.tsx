import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { CommerceSalesPanel } from "@/components/sales/commerce-sales-panel";
import { FinanceSalesOverview } from "@/components/sales/finance-sales-overview";

export default async function SalesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "COMERCIO", "OPERADOR", "GESTOR_FINANCIERO"].includes(user.role)) {
    redirect("/overview");
  }

  if (user.role === "COMERCIO") {
    const commerceId = typeof user.commerceId === "string" ? user.commerceId.trim() : "";
    if (!commerceId) {
      redirect("/login");
    }

    const [commerce, sales] = await Promise.all([
      prisma.commerce.findUnique({
        where: { id: commerceId },
        select: {
          id: true,
          businessName: true,
        },
      }),
      prisma.sale.findMany({
        where: { commerceId },
        select: {
          id: true,
          createdAt: true,
          saleValue: true,
          installments: true,
          serial: true,
          paymentStatus: true,
          paymentScheduledAt: true,
          paymentPaidAt: true,
          client: {
            select: {
              fullName: true,
              cc: true,
              address: true,
              phone: true,
              email: true,
              contractAccount: true,
            },
          },
          product: {
            select: {
              name: true,
            },
          },
          lineItems: true,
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
        sales={sales.map((sale) => ({
          id: sale.id,
          createdAt: sale.createdAt.toISOString(),
          saleValue: Number(sale.saleValue),
          installments: sale.installments,
          serial: sale.serial,
          paymentStatus: sale.paymentStatus,
          paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
          paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
          client: sale.client,
          product: sale.product,
          lineItems: sale.lineItems.map((item) => ({
            ...item,
            unitValue: Number(item.unitValue),
            totalValue: Number(item.totalValue),
          })),
          evidences: sale.evidences.map((evidence) => ({
            ...evidence,
            gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
            gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
          })),
        }))}
      />
    );
  }

  if (user.role === "GESTOR_FINANCIERO") {
    const sales = await prisma.sale.findMany({
      select: {
        id: true,
        createdAt: true,
        saleValue: true,
        installments: true,
        serial: true,
        paymentStatus: true,
        paymentScheduledAt: true,
        paymentPaidAt: true,
        commerce: {
          select: {
            businessName: true,
            nit: true,
            avantiStatus: true,
            businessLine: true,
            redescuentoPct: true,
            advisorOwner: {
              select: {
                name: true,
                codigoAsesor: true,
              },
            },
          },
        },
        client: {
          select: {
            fullName: true,
            cc: true,
            address: true,
            phone: true,
            email: true,
            contractAccount: true,
          },
        },
        product: {
          select: {
            name: true,
          },
        },
        lineItems: true,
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
      <FinanceSalesOverview
        sales={sales.map((sale) => ({
          id: sale.id,
          createdAt: sale.createdAt.toISOString(),
          saleValue: Number(sale.saleValue),
          installments: sale.installments,
          serial: sale.serial,
          paymentStatus: sale.paymentStatus,
          paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
          paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
          commerce: {
            ...sale.commerce,
            redescuentoPct: Number(sale.commerce.redescuentoPct),
          },
          client: sale.client,
          product: sale.product,
          lineItems: sale.lineItems.map((item) => ({
            ...item,
            unitValue: Number(item.unitValue),
            totalValue: Number(item.totalValue),
          })),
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
    select: {
      id: true,
      createdAt: true,
      saleValue: true,
      installments: true,
      serial: true,
      paymentStatus: true,
      paymentScheduledAt: true,
      paymentPaidAt: true,
      commerce: {
        select: {
          businessName: true,
          nit: true,
          avantiStatus: true,
          businessLine: true,
          redescuentoPct: true,
          advisorOwner: {
            select: {
              name: true,
              codigoAsesor: true,
            },
          },
        },
      },
      client: {
        select: {
          fullName: true,
          cc: true,
          address: true,
          phone: true,
          email: true,
          contractAccount: true,
        },
      },
      product: {
        select: {
          name: true,
        },
      },
      lineItems: true,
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
    <FinanceSalesOverview
      viewerLabel={user.role === "ADMIN" ? "Administrador" : "Operación"}
      sales={sales.map((sale) => ({
        id: sale.id,
        createdAt: sale.createdAt.toISOString(),
        saleValue: Number(sale.saleValue),
        installments: sale.installments,
        serial: sale.serial,
        paymentStatus: sale.paymentStatus,
        paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
        paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
        commerce: {
          ...sale.commerce,
          redescuentoPct: Number(sale.commerce.redescuentoPct),
        },
        client: sale.client,
        product: sale.product,
        lineItems: sale.lineItems.map((item) => ({
          ...item,
          unitValue: Number(item.unitValue),
          totalValue: Number(item.totalValue),
        })),
        evidences: sale.evidences.map((evidence) => ({
          ...evidence,
          gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
          gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
        })),
      }))}
    />
  );
}
