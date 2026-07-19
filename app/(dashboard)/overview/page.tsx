import prisma from "@/lib/prisma";
import Link from "next/link";
import { getCurrentUser } from "@/app/auth-actions";
import { RejectionReasonDialog } from "@/components/dashboard/rejection-reason-dialog";
import { OverviewContent } from "@/components/dashboard/overview-content";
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
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_LEGAL_VALIDATION,
  COMMERCE_STATUS_ACTIVE,
  getComplianceDecisionLabel,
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

  if (user.role === "COMERCIO") {
    redirect("/sales");
  }

  if (user.role === "OFICIAL_CUMPLIMIENTO") {
    const [processedCount, approvedCount, rejectedCount, pendingReviewCount, resentForReviewCount, recentResubmissions, managedCommerces] = await Promise.all([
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
      prisma.commerce.count({
        where: {
          status: COMMERCE_INITIAL_STATUS,
          onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
        },
      }),
      prisma.commerce.count({
        where: {
          status: COMMERCE_INITIAL_STATUS,
          onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
          rejectedAt: { not: null },
        },
      }),
      prisma.commerce.findMany({
        where: {
          status: COMMERCE_INITIAL_STATUS,
          onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
          rejectedAt: { not: null },
        },
        select: {
          id: true,
          businessName: true,
          nit: true,
          updatedAt: true,
        },
        orderBy: {
          updatedAt: "desc",
        },
        take: 3,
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

        <div className="grid gap-4 lg:grid-cols-2">
          <Link href="/approvals" className="block h-full">
            <Card className="h-full cursor-pointer border-sky-200 bg-sky-50/70 transition-colors hover:bg-sky-100/80">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-sky-900">
                  Tienes {pendingReviewCount} aprobación{pendingReviewCount === 1 ? "" : "es"} pendiente{pendingReviewCount === 1 ? "" : "s"} por revisión
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-sky-700">{pendingReviewCount}</div>
                <p className="text-sm text-sky-900/80">
                  Ingresa a Aprobaciones para revisar los expedientes jurídicos que esperan concepto.
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/approvals" className="block">
            <Card
              className={
                resentForReviewCount > 0
                  ? "h-full border-amber-200 bg-amber-50/70 transition-colors hover:bg-amber-100/80"
                  : "h-full border-slate-200 bg-slate-50/70 transition-colors hover:bg-slate-100/80"
              }
            >
              <CardHeader className="pb-2">
                <CardTitle
                  className={
                    resentForReviewCount > 0
                      ? "text-sm font-medium text-amber-900"
                      : "text-sm font-medium text-slate-700"
                  }
                >
                  Reenvíos subsanables pendientes de nueva revisión
                </CardTitle>
              </CardHeader>
              <CardContent className="flex h-full flex-col justify-between space-y-2">
                <div
                  className={
                    resentForReviewCount > 0
                      ? "text-3xl font-bold text-amber-700"
                      : "text-3xl font-bold text-slate-600"
                  }
                >
                  {resentForReviewCount}
                </div>
                <p
                  className={
                    resentForReviewCount > 0
                      ? "text-sm text-amber-900/80"
                      : "text-sm text-slate-600"
                  }
                >
                  Revisa los expedientes que ya fueron corregidos por el asesor.
                </p>
              </CardContent>
            </Card>
          </Link>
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

  const commerceScopeFilter = isAdvisorRole(user.role)
    ? {
        advisorOwnerId: user.id,
      }
    : undefined;

  const salesScopeFilter = isAdvisorRole(user.role)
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
                href: "/overview#ventas-mis-comercios",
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
