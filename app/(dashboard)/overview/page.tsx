import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { OverviewContent } from "@/components/dashboard/overview-content";
import { buildAdvisorCommerceScopePrefix } from "@/lib/commerce-flow";

export default async function OverviewPage() {
  const user = await getCurrentUser();
  const advisorScopePrefix =
    user?.role === "GESTOR_VANTI" ? buildAdvisorCommerceScopePrefix(user.id) : null;

  const commerceScopeFilter = advisorScopePrefix
    ? {
        attachments: {
          some: {
            url: {
              contains: advisorScopePrefix,
            },
          },
        },
      }
    : undefined;

  const salesScopeFilter = advisorScopePrefix
    ? {
        commerce: commerceScopeFilter,
      }
    : undefined;

  const totalCommerces = await prisma.commerce.count({
    where: commerceScopeFilter,
  });
  const pendingCommerces = await prisma.commerce.count({
    where: {
      ...(commerceScopeFilter ?? {}),
      status: "PENDING",
    },
  });

  const totalSales = await prisma.sale.count({
    where: salesScopeFilter,
  });
  const salesWithGpsEvidence = await prisma.sale.count({
    where: {
      ...(salesScopeFilter ?? {}),
      evidences: {
        some: {
          type: "PRODUCT_DELIVERY_PHOTO",
          gpsLat: { not: null },
          gpsLong: { not: null },
        },
      },
    },
  });

  const recentSales = await prisma.sale.findMany({
    take: 5,
    where: salesScopeFilter,
    include: {
      commerce: true,
      client: true,
      product: true,
      evidences: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const recentSalesUi = recentSales.map((s) => ({
    id: s.id,
    createdAt: s.createdAt.toISOString(),
    saleValue: s.saleValue.toString(),
    commerce: s.commerce ? { businessName: s.commerce.businessName } : null,
    client: s.client ? { fullName: s.client.fullName } : null,
    product: s.product ? { name: s.product.name } : null,
    evidences: s.evidences.map((e) => ({
      type: e.type,
      gpsLat: e.gpsLat ? e.gpsLat.toString() : null,
      gpsLong: e.gpsLong ? e.gpsLong.toString() : null,
    })),
  }));

  const approvedCommerces = await prisma.commerce.count({
    where: {
      ...(commerceScopeFilter ?? {}),
      status: "APPROVED",
    },
  });
  const rejectedCommerces = await prisma.commerce.count({
    where: {
      ...(commerceScopeFilter ?? {}),
      status: "REJECTED",
    },
  });

  const salesAggregate = await prisma.sale.aggregate({
    where: salesScopeFilter,
    _sum: { saleValue: true },
  });
  const commissionEstimate = Number(salesAggregate._sum.saleValue ?? 0) * 0.1;

  const chartData = [
    { name: "Pendiente", value: pendingCommerces },
    { name: "Aprobado", value: approvedCommerces },
    { name: "Rechazado", value: rejectedCommerces },
  ];

  const kpiData = {
    totalCommerces,
    pendingCommerces,
    totalSales,
    salesWithGpsEvidence,
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h2>
      <OverviewContent 
        kpiData={kpiData} 
        chartData={chartData} 
        recentSales={recentSalesUi} 
        secondaryMetric={
          user?.role === "GESTOR_VANTI"
            ? {
                label: "Comisiones",
                href: "/sales",
                value: `$${commissionEstimate.toLocaleString("es-CO", {
                  maximumFractionDigits: 0,
                })}`,
              }
            : undefined
        }
        role={user?.role ?? null}
      />
    </div>
  );
}
