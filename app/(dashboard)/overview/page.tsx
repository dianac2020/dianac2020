import prisma from "@/lib/prisma";
import { OverviewContent } from "@/components/dashboard/overview-content";

export default async function OverviewPage() {
  const totalCommerces = await prisma.commerce.count();
  const pendingCommerces = await prisma.commerce.count({
    where: { status: "PENDING" },
  });

  const totalSales = await prisma.sale.count();
  const salesWithGpsEvidence = await prisma.sale.count({
    where: {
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
    where: { status: "APPROVED" },
  });
  const rejectedCommerces = await prisma.commerce.count({
    where: { status: "REJECTED" },
  });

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
      />
    </div>
  );
}
