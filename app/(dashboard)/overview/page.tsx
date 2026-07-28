import prisma from "@/lib/prisma";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/app/auth-actions";
import { LegalDashboardVisuals } from "@/components/dashboard/legal-dashboard-visuals";
import { OverviewContent } from "@/components/dashboard/overview-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_LEGAL_VALIDATION,
  COMMERCE_STATUS_APPROVED,
  COMMERCE_STATUS_ACTIVE,
  COMMERCE_STATUS_CHANGES_REQUIRED,
  COMMERCE_STATUS_REJECTED,
} from "@/lib/commerce-flow";
import { getSaleSupportSummary } from "@/lib/ally-sales";
import { ADVISOR_COMPATIBLE_ROLES, isAdvisorRole, isStandardAdvisor } from "@/lib/role-access";
import { resolveSaleBusinessLine } from "@/lib/sale-business-lines";
import { redirect } from "next/navigation";

const DASHBOARD_BUSINESS_LINES = [
  "Movilidad",
  "Construcción",
  "Tecnología",
  "Electrodomésticos",
  "Mixta",
] as const;

function getCurrentMonthRange() {
  const now = new Date();
  return {
    monthStart: new Date(now.getFullYear(), now.getMonth(), 1),
    nextMonthStart: new Date(now.getFullYear(), now.getMonth() + 1, 1),
  };
}

function normalizeBusinessLineLabel(rawValue: string | null | undefined) {
  if (!rawValue) {
    return null;
  }

  return resolveSaleBusinessLine(rawValue)?.label ?? (rawValue.trim() || null);
}

function getSaleDashboardBusinessLine(
  rawLineItems: string[],
  commerceBusinessLine: string | null | undefined,
): (typeof DASHBOARD_BUSINESS_LINES)[number] {
  const normalizedLines = Array.from(
    new Set(
      rawLineItems
        .map((businessLine) => normalizeBusinessLineLabel(businessLine))
        .filter((businessLine): businessLine is string => Boolean(businessLine)),
    ),
  );

  if (normalizedLines.length > 1) {
    return "Mixta";
  }

  const resolvedLine = normalizedLines[0] ?? normalizeBusinessLineLabel(commerceBusinessLine);

  if (resolvedLine && DASHBOARD_BUSINESS_LINES.includes(resolvedLine as (typeof DASHBOARD_BUSINESS_LINES)[number])) {
    return resolvedLine as (typeof DASHBOARD_BUSINESS_LINES)[number];
  }

  return "Mixta";
}

function isSalePaid(paymentStatus: string, paymentPaidAt: Date | null) {
  if (paymentPaidAt) {
    return true;
  }

  const normalizedStatus = paymentStatus.trim().toLowerCase();

  return (
    normalizedStatus.includes("pagado") ||
    normalizedStatus.includes("pago registrado") ||
    normalizedStatus.includes("conciliado")
  );
}

function getAdvisorRadicationOutcome(input: {
  paymentStatus: string;
  paymentPaidAt: Date | null;
  evidences: Array<{
    type: string;
    url: string;
    gpsLat: Prisma.Decimal | null;
    gpsLong: Prisma.Decimal | null;
  }>;
}) {
  if (isSalePaid(input.paymentStatus, input.paymentPaidAt)) {
    return "Aprobado" as const;
  }

  const normalizedStatus = input.paymentStatus.trim().toLowerCase();
  const supports = getSaleSupportSummary(
    input.evidences.map((evidence) => ({
      type: evidence.type,
      url: evidence.url,
      gpsLat: evidence.gpsLat != null ? Number(evidence.gpsLat) : null,
      gpsLong: evidence.gpsLong != null ? Number(evidence.gpsLong) : null,
    })),
  );

  if (
    normalizedStatus.includes("observado") ||
    normalizedStatus.includes("rechazado") ||
    !supports.clientIdPhoto ||
    !supports.productPhoto
  ) {
    return "Rechazado" as const;
  }

  return "Pendiente" as const;
}

export default async function OverviewPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (isStandardAdvisor(user)) {
    redirect("/commerces");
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
    const [processedCount, approvedCount, rejectedCount, pendingReviewCount, resentForReviewCount] = await Promise.all([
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
    ]);

    const complianceDecisionChartData = [
      { name: "Aprobados", value: approvedCount, color: "#16a34a" },
      { name: "Rechazados", value: rejectedCount, color: "#dc2626" },
      { name: "Pendientes", value: pendingReviewCount, color: "#2563eb" },
    ];
    const rejectionInsights = [
      { name: "Documentación incompleta", value: 5, color: "#dc2626" },
      { name: "Por motivos de prueba", value: 2, color: "#f97316" },
      { name: "NIT no válido", value: 1, color: "#2563eb" },
    ];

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
                  Ingresa a Auditoría para revisar los expedientes jurídicos que esperan concepto.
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
          <Link href="/approvals?tab=history" className="block h-full">
            <Card className="h-full cursor-pointer transition-colors hover:bg-muted/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Procesados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{processedCount}</div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/approvals?tab=history&decision=APPROVED" className="block h-full">
            <Card className="h-full cursor-pointer transition-colors hover:bg-emerald-50/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Aprobados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-emerald-600">{approvedCount}</div>
              </CardContent>
            </Card>
          </Link>
          <Link href="/approvals?tab=history&decision=REJECTED" className="block h-full">
            <Card className="h-full cursor-pointer transition-colors hover:bg-rose-50/70">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Rechazados</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-rose-600">{rejectedCount}</div>
              </CardContent>
            </Card>
          </Link>
        </div>

        <LegalDashboardVisuals
          decisions={complianceDecisionChartData}
          rejectionReasons={rejectionInsights}
        />
      </div>
    );
  }

  const advisorRole = isAdvisorRole(user.role);
  const advisorLeaderView = advisorRole && user.canCreateAdvisors === true;

  const advisorCommerceScopeFilter = advisorRole
    ? advisorLeaderView
      ? {
          advisorOwner: {
            role: {
              in: [...ADVISOR_COMPATIBLE_ROLES],
            },
          },
        }
      : {
          advisorOwnerId: user.id,
        }
    : undefined;

  const commerceScopeFilter = advisorCommerceScopeFilter;

  const salesScopeFilter = advisorRole
    ? {
        commerce: advisorCommerceScopeFilter,
      }
    : undefined;

  if (advisorRole) {
    const [totalCommerces, scopedSales] =
      await Promise.all([
        prisma.commerce.count({
          where: commerceScopeFilter,
        }),
        prisma.sale.findMany({
          where: salesScopeFilter,
          include: {
            commerce: {
              include: {
                advisorOwner: {
                  select: {
                    name: true,
                    email: true,
                  },
                },
              },
            },
            client: true,
            product: true,
            evidences: true,
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

    const pendingRadications = scopedSales.filter(
      (sale) => getAdvisorRadicationOutcome(sale) === "Pendiente",
    ).length;
    const totalSalesAmount = scopedSales.reduce((sum, sale) => sum + Number(sale.saleValue), 0);
    const salesWithGpsEvidence = scopedSales.filter((sale) =>
      sale.evidences.some((evidence) => evidence.gpsLat != null && evidence.gpsLong != null),
    ).length;
    const chartBuckets = scopedSales.reduce(
      (accumulator, sale) => {
        const outcome = getAdvisorRadicationOutcome(sale);
        accumulator[outcome] += 1;
        return accumulator;
      },
      {
        Pendiente: 0,
        Aprobado: 0,
        Rechazado: 0,
      } as Record<"Pendiente" | "Aprobado" | "Rechazado", number>,
    );

    const recentSalesUi = scopedSales.map((s) => ({
      id: s.id,
      createdAt: s.createdAt.toISOString(),
      saleValue: s.saleValue.toString(),
      commerce: s.commerce ? { businessName: s.commerce.businessName } : null,
      client: s.client ? { fullName: s.client.fullName } : null,
      product: s.product ? { name: s.product.name } : null,
      advisor: s.commerce?.advisorOwner
        ? {
            name: s.commerce.advisorOwner.name || s.commerce.advisorOwner.email || "Sin asesor",
          }
        : null,
      evidences: s.evidences.map((e) => ({
        type: e.type,
        gpsLat: e.gpsLat ? e.gpsLat.toString() : null,
        gpsLong: e.gpsLong ? e.gpsLong.toString() : null,
      })),
    }));

    const teamPerformance = Array.from(
      scopedSales.reduce((accumulator, sale) => {
        const advisorName =
          sale.commerce?.advisorOwner?.name?.trim() ||
          sale.commerce?.advisorOwner?.email?.trim() ||
          "Sin asesor";
        const current = accumulator.get(advisorName) ?? 0;
        accumulator.set(advisorName, current + Number(sale.saleValue));
        return accumulator;
      }, new Map<string, number>()),
    )
      .map(([advisorName, totalSales]) => ({
        advisorName,
        totalSales,
      }))
      .sort((a, b) => b.totalSales - a.totalSales);

    const chartData = [
      { name: "Pendiente", value: chartBuckets.Pendiente },
      { name: "Aprobado", value: chartBuckets.Aprobado },
      { name: "Rechazado", value: chartBuckets.Rechazado },
    ];

    const kpiData = {
      totalCommerces,
      pendingCommerces: pendingRadications,
      totalSales: scopedSales.length,
      salesWithGpsEvidence,
    };

    const commissionEstimate = totalSalesAmount * 0.1;

    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h2>
        <OverviewContent
          kpiData={kpiData}
          chartData={chartData}
          recentSales={recentSalesUi}
          secondaryMetric={{
            label: advisorLeaderView ? "Comisiones del Equipo" : "Mis Comisiones",
            href: "/overview#ventas-mis-comercios",
            value: `$${commissionEstimate.toLocaleString("es-CO", {
              maximumFractionDigits: 0,
            })}`,
          }}
          advisorDashboard={{
            isLeader: advisorLeaderView,
            showAdvisorColumn: advisorLeaderView,
            tableTitle: advisorLeaderView ? "Monitoreo de Radicaciones del Equipo" : "Ventas de Mis Comercios",
            chartTitle: advisorLeaderView ? "Rendimiento General del Equipo" : "Estados de Mis Radicaciones",
            detailHref: "/advisors?tab=list",
            teamPerformance,
            kpis: {
              commerceLabel: advisorLeaderView ? "Comercios" : "Mis Comercios",
              commerceValue: totalCommerces,
              pendingLabel: advisorLeaderView ? "Pendientes" : "Mis Pendientes",
              pendingValue: pendingRadications,
              salesLabel: advisorLeaderView ? "Ventas" : "Mis Ventas",
              salesValue: `$${totalSalesAmount.toLocaleString("es-CO", {
                maximumFractionDigits: 0,
              })}`,
              secondaryLabel: advisorLeaderView ? "Comisiones" : "Mis Comisiones",
            },
          }}
          role={user.role}
        />
      </div>
    );
  }

  const { monthStart, nextMonthStart } = getCurrentMonthRange();
  const seventyTwoHoursAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);

  const [totalCommerces, pendingCommerces, approvedCommerces, rejectedCommerces, onboardingCommerces, observedCommerces, salesAnalytics] =
    await Promise.all([
      prisma.commerce.count({
        where: commerceScopeFilter,
      }),
      prisma.commerce.count({
        where: {
          ...(commerceScopeFilter ?? {}),
          status: { in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_CHANGES_REQUIRED] },
        },
      }),
      prisma.commerce.count({
        where: {
          ...(commerceScopeFilter ?? {}),
          status: { in: [COMMERCE_STATUS_APPROVED, COMMERCE_STATUS_ACTIVE] },
        },
      }),
      prisma.commerce.count({
        where: {
          ...(commerceScopeFilter ?? {}),
          status: COMMERCE_STATUS_REJECTED,
        },
      }),
      prisma.commerce.count({
        where: {
          ...(commerceScopeFilter ?? {}),
          status: { in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_CHANGES_REQUIRED, COMMERCE_STATUS_APPROVED] },
        },
      }),
      prisma.commerce.count({
        where: {
          ...(commerceScopeFilter ?? {}),
          status: { in: [COMMERCE_STATUS_CHANGES_REQUIRED, COMMERCE_STATUS_REJECTED] },
        },
      }),
      prisma.sale.findMany({
        where: salesScopeFilter,
        select: {
          id: true,
          saleValue: true,
          paymentStatus: true,
          paymentPaidAt: true,
          createdAt: true,
          lineItems: {
            select: {
              businessLine: true,
            },
          },
          evidences: {
            select: {
              type: true,
              url: true,
              gpsLat: true,
              gpsLong: true,
            },
          },
          commerce: {
            select: {
              id: true,
              status: true,
              businessLine: true,
            },
          },
        },
      }),
    ]);

  const totalSales = salesAnalytics.length;
  const monthlySales = salesAnalytics.filter((sale) => sale.createdAt >= monthStart && sale.createdAt < nextMonthStart);
  const activeTransactingCommerces = new Set(
    salesAnalytics
      .filter((sale) => sale.commerce.status === COMMERCE_STATUS_ACTIVE)
      .map((sale) => sale.commerce.id),
  ).size;

  const operationsInProgress = salesAnalytics.filter((sale) => !isSalePaid(sale.paymentStatus, sale.paymentPaidAt)).length;
  const monthlyBilling = monthlySales.reduce((sum, sale) => sum + Number(sale.saleValue), 0);
  const salesWithGpsEvidence = salesAnalytics.filter((sale) =>
    sale.evidences.some(
      (evidence) =>
        ["PRODUCT_DELIVERY_EVIDENCE", "PRODUCT_DELIVERY_PHOTO"].includes(evidence.type) &&
        evidence.gpsLat != null &&
        evidence.gpsLong != null,
    ),
  ).length;

  const missingSupportAlerts = salesAnalytics.filter((sale) => {
    const supports = getSaleSupportSummary(
      sale.evidences.map((evidence) => ({
        type: evidence.type,
        url: evidence.url,
        gpsLat: evidence.gpsLat != null ? Number(evidence.gpsLat) : null,
        gpsLong: evidence.gpsLong != null ? Number(evidence.gpsLong) : null,
      })),
    );

    return !supports.clientIdPhoto || !supports.productPhoto;
  }).length;

  const stalledValidationCount = salesAnalytics.filter(
    (sale) => sale.createdAt <= seventyTwoHoursAgo && !isSalePaid(sale.paymentStatus, sale.paymentPaidAt),
  ).length;

  const businessLineTotals = DASHBOARD_BUSINESS_LINES.reduce(
    (accumulator, line) => ({
      ...accumulator,
      [line]: 0,
    }),
    {} as Record<(typeof DASHBOARD_BUSINESS_LINES)[number], number>,
  );

  monthlySales.forEach((sale) => {
    const businessLine = getSaleDashboardBusinessLine(
      sale.lineItems.map((item) => item.businessLine),
      sale.commerce.businessLine,
    );
    businessLineTotals[businessLine] += Number(sale.saleValue);
  });

  const chartData = [
    { name: "Pendiente", value: pendingCommerces },
    { name: "Aprobado", value: approvedCommerces },
    { name: "Rechazado", value: rejectedCommerces },
  ];

  const businessLineData = DASHBOARD_BUSINESS_LINES.map((name) => ({
    name,
    value: businessLineTotals[name],
  }));

  const adminAlerts = [
    {
      id: "missing-supports",
      title: "Alertas documentales faltantes",
      count: missingSupportAlerts,
      description: "Ventas con soportes incompletos o evidencia de entrega pendiente de validación.",
      href: "/sales",
      tone: missingSupportAlerts > 0 ? "red" : "green",
    },
    {
      id: "stalled-validation",
      title: "Ventas estancadas en validación",
      count: stalledValidationCount,
      description: "Transacciones abiertas por más de 72 horas sin cierre operativo o pago conciliado.",
      href: "/sales",
      tone: stalledValidationCount > 0 ? "amber" : "green",
    },
    {
      id: "onboarding-bottlenecks",
      title: "Comercios observados en onboarding",
      count: observedCommerces,
      description: "Expedientes con ajustes requeridos o rechazos que pueden frenar la activación comercial.",
      href: "/commerces",
      tone: observedCommerces > 0 ? "blue" : "green",
    },
  ] as const;

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h2>
      <OverviewContent
        kpiData={{
          totalCommerces,
          pendingCommerces,
          totalSales,
          salesWithGpsEvidence,
        }}
        chartData={chartData}
        recentSales={[]}
        role={user.role}
        adminDashboard={{
          summary: {
            totalCommerces,
            activeTransactingCommerces,
            onboardingCommerces,
            operationsInProgress,
            monthlyBilling,
            gpsDevicesActive: salesWithGpsEvidence,
          },
          businessLineData,
          alerts: adminAlerts.map((alert) => ({ ...alert })),
        }}
      />
    </div>
  );
}
