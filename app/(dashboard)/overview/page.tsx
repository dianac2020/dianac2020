import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { RejectionReasonDialog } from "@/components/dashboard/rejection-reason-dialog";
import { OverviewContent } from "@/components/dashboard/overview-content";
import { AdvisorTrackingTable } from "@/components/approvals/advisor-tracking-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  buildAdvisorCommerceScopePrefix,
  COMMERCE_STATUS_ACTIVE,
  getComplianceDecisionLabel,
  getCommerceStageLabel,
  getCommerceStatusLabel,
  getCommerceTrackingObservation,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { redirect } from "next/navigation";

export default async function OverviewPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "GESTOR_FINANCIERO") {
    redirect("/contracts");
  }

  if (user.role === "ALIADO_AVANTI") {
    redirect("/avanti/dashboard");
  }

  if (user.role === "OFICIAL_CUMPLIMIENTO") {
    const [processedCount, approvedCount, rejectedCount, managedCommerces] = await Promise.all([
      prisma.commerce.count({
        where: {
          complianceReviewedById: user.id,
          complianceDecision: { not: null },
        },
      }),
      prisma.commerce.count({
        where: {
          complianceReviewedById: user.id,
          complianceDecision: "APPROVED",
        },
      }),
      prisma.commerce.count({
        where: {
          complianceReviewedById: user.id,
          complianceDecision: "REJECTED",
        },
      }),
      prisma.commerce.findMany({
        where: {
          complianceReviewedById: user.id,
          complianceDecision: { not: null },
        },
        select: {
          id: true,
          businessName: true,
          nit: true,
          complianceDecision: true,
          rejectionReason: true,
          complianceReviewedAt: true,
        },
        orderBy: {
          complianceReviewedAt: "desc",
        },
      }),
    ]);

    const dateFormatter = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      dateStyle: "medium",
    });

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-foreground">Dashboard Jurídico</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Consolide el avance de los expedientes revisados por cumplimiento.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Procesados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground">{processedCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Aprobados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-600">{approvedCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Rechazados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-rose-600">{rejectedCount}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Histórico de expedientes gestionados</CardTitle>
          </CardHeader>
          <CardContent>
            {managedCommerces.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
                Aún no hay expedientes procesados por Andrea en este entorno local.
              </div>
            ) : (
              <>
                <div className="space-y-3 sm:hidden">
                  {managedCommerces.map((commerce) => (
                    <div key={commerce.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground">{commerce.businessName}</div>
                          <div className="mt-1 text-sm text-muted-foreground">{commerce.nit}</div>
                        </div>
                        <Badge
                          variant="outline"
                          className={
                            commerce.complianceDecision === "APPROVED"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }
                        >
                          {getComplianceDecisionLabel(commerce.complianceDecision)}
                        </Badge>
                      </div>
                      <div className="mt-3 text-xs text-muted-foreground">
                        Gestionado el {commerce.complianceReviewedAt ? dateFormatter.format(commerce.complianceReviewedAt) : "—"}
                      </div>
                      <div className="mt-3">
                        <RejectionReasonDialog rejectionReason={commerce.rejectionReason} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto sm:block">
                  <Table className="min-w-[760px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Comercio</TableHead>
                        <TableHead>NIT</TableHead>
                        <TableHead>Estado final</TableHead>
                        <TableHead>Motivo de rechazo</TableHead>
                        <TableHead>Gestionado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {managedCommerces.map((commerce) => (
                        <TableRow key={commerce.id}>
                          <TableCell className="font-medium">{commerce.businessName}</TableCell>
                          <TableCell>{commerce.nit}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                commerce.complianceDecision === "APPROVED"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-rose-200 bg-rose-50 text-rose-700"
                              }
                            >
                              {getComplianceDecisionLabel(commerce.complianceDecision)}
                            </Badge>
                          </TableCell>
                          <TableCell className="w-[320px]">
                            <RejectionReasonDialog
                              rejectionReason={commerce.complianceDecision === "REJECTED" ? commerce.rejectionReason : null}
                            />
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {commerce.complianceReviewedAt ? dateFormatter.format(commerce.complianceReviewedAt) : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const advisorScopePrefix = isAdvisorRole(user.role) ? buildAdvisorCommerceScopePrefix(user.id) : null;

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

  const trackedCommerces = isAdvisorRole(user.role)
    ? await prisma.commerce.findMany({
        where: commerceScopeFilter,
        select: {
          id: true,
          nit: true,
          businessName: true,
          status: true,
          onboardingStep: true,
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const approvedCommerces = await prisma.commerce.count({
    where: {
      ...(commerceScopeFilter ?? {}),
      status: { in: ["APPROVED", COMMERCE_STATUS_ACTIVE] },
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
          isAdvisorRole(user?.role)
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
      {isAdvisorRole(user.role) ? (
        <Card>
          <CardHeader>
            <CardTitle>Seguimiento del trámite</CardTitle>
          </CardHeader>
          <CardContent>
            <AdvisorTrackingTable
              items={trackedCommerces.map((commerce) => ({
                id: commerce.id,
                nit: commerce.nit,
                businessName: commerce.businessName,
                statusLabel: getCommerceStatusLabel(commerce.status),
                stageLabel: getCommerceStageLabel(commerce.onboardingStep, commerce.status),
                observation: getCommerceTrackingObservation(commerce.status, commerce.onboardingStep),
              }))}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
