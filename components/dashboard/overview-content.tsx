'use client'

import Link from "next/link";
import { Building2, Clock, DollarSign, FileImage, MapPin, Package, Percent, ShieldCheck, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OverviewChart } from "@/components/dashboard/overview-chart";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isAdvisorRole } from "@/lib/role-access";

type ChartDatum = {
  name: string;
  value: number;
};

type BusinessLineDatum = {
  name: string;
  value: number;
};

type OperationAlert = {
  id: string;
  title: string;
  count: number;
  description: string;
  href: string;
  tone: "red" | "amber" | "blue" | "green";
};

const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});

function formatDateLabel(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatCompactCurrency(value: number) {
  if (value === 0) {
    return "$0";
  }

  return new Intl.NumberFormat("es-CO", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

type RecentSale = {
  id: string;
  createdAt: string | Date;
  saleValue: string | number;
  commerce: { businessName: string } | null;
  client: { fullName: string } | null;
  product: { name: string } | null;
  advisor?: { name: string } | null;
  evidences: Array<{
    type: string;
    gpsLat: string | number | null;
    gpsLong: string | number | null;
  }>;
};

type AdvisorPerformanceDatum = {
  advisorName: string;
  totalSales: number;
};

interface OverviewContentProps {
  kpiData: {
    totalCommerces: number;
    pendingCommerces: number;
    totalSales: number;
    salesWithGpsEvidence: number;
  };
  chartData: ChartDatum[];
  recentSales: RecentSale[];
  secondaryMetric?: {
    label: string;
    value: string | number;
    href: string;
  };
  advisorDashboard?: {
    isLeader: boolean;
    showAdvisorColumn: boolean;
    tableTitle: string;
    chartTitle: string;
    detailHref: string;
    teamPerformance: AdvisorPerformanceDatum[];
    kpis: {
      commerceLabel: string;
      commerceValue: string | number;
      pendingLabel: string;
      pendingValue: string | number;
      salesLabel: string;
      salesValue: string | number;
      secondaryLabel: string;
    };
  };
  role?: string | null;
  adminDashboard?: {
    summary: {
      totalCommerces: number;
      activeTransactingCommerces: number;
      onboardingCommerces: number;
      operationsInProgress: number;
      monthlyBilling: number;
      gpsDevicesActive: number;
    };
    businessLineData: BusinessLineDatum[];
    alerts: OperationAlert[];
  };
}

function getGpsCoordinates(evidences: RecentSale["evidences"]) {
  const gpsEvidence = evidences.find(
    (e) => e.type === "PRODUCT_DELIVERY_PHOTO" && e.gpsLat != null && e.gpsLong != null,
  );

  const latitude = Number(gpsEvidence?.gpsLat ?? 4.711);
  const longitude = Number(gpsEvidence?.gpsLong ?? -74.0721);

  return { latitude, longitude };
}

function EvidenceActionButton({
  label,
  className,
  children,
}: {
  label: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={`inline-flex items-center font-semibold text-xs px-2.5 py-1 rounded-md transition-all ${className}`}
        >
          {label}
        </button>
      </DialogTrigger>
      {children}
    </Dialog>
  );
}

function DeliveryEvidenceDialog({ sale }: { sale: RecentSale }) {
  return (
    <EvidenceActionButton
      label="Entrega"
      className="border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-600 hover:text-white"
    >
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Auditoría de Evidencias - Venta Directa</DialogTitle>
          <DialogDescription>
            Valide visualmente la identidad del cliente y la entrega física del producto registrada en la operación.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-muted/20 p-4">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-sky-600" />
              <p className="text-sm font-semibold text-foreground">Soporte de Identidad</p>
            </div>
            <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-100">
              <div className="flex flex-col items-center gap-3 text-center">
                <FileImage className="h-12 w-12 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-700">Foto de la Cédula del Cliente</p>
                  <p className="mt-1 text-xs text-slate-500">{sale.client?.fullName ?? "Cliente sin nombre"}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-muted/20 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Package className="h-5 w-5 text-emerald-600" />
              <p className="text-sm font-semibold text-foreground">Soporte de Entrega</p>
            </div>
            <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-100">
              <div className="flex flex-col items-center gap-3 text-center">
                <FileImage className="h-12 w-12 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-700">Foto del Producto Entregado en el Punto de Venta</p>
                  <p className="mt-1 text-xs text-slate-500">{sale.product?.name ?? "Producto no disponible"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button">Entendido</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </EvidenceActionButton>
  );
}

function GpsEvidenceDialog({ evidences }: { evidences: RecentSale["evidences"] }) {
  const { latitude, longitude } = getGpsCoordinates(evidences);
  const mapSrc = `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;

  return (
    <EvidenceActionButton
      label="GPS"
      className="border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Geolocalización de la Operación</DialogTitle>
          <DialogDescription>
            Revise el punto exacto reportado por el Comercio Aliado durante el registro de la solicitud.
          </DialogDescription>
        </DialogHeader>
        <div className="overflow-hidden rounded-2xl border border-border bg-muted/20 p-4">
          <div className="flex h-80 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <iframe
              title="Mapa de geolocalización de la operación"
              src={mapSrc}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-background/80 p-3 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <p>
              Coordenadas registradas automáticamente por el navegador del Comercio Aliado al momento de guardar la
              solicitud de venta.
            </p>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button">Entendido</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </EvidenceActionButton>
  );
}

const BUSINESS_LINE_COLORS: Record<string, string> = {
  Movilidad: "#7c3aed",
  Construcción: "#f59e0b",
  Tecnología: "#2563eb",
  Electrodomésticos: "#16a34a",
  Mixta: "#0f766e",
};

function SalesByBusinessLineChart({ data }: { data: BusinessLineDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (total === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no hay ventas del mes en curso para visualizar por línea de negocio.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={formatCompactCurrency}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={120}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--foreground))", fontWeight: 600 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(37, 99, 235, 0.06)" }}
              formatter={(value: number | string | undefined) =>
                formatCurrency(typeof value === "number" ? value : Number(value ?? 0))
              }
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--background))",
                boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
              }}
            />
            <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={28}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={BUSINESS_LINE_COLORS[entry.name] ?? "#64748b"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: BUSINESS_LINE_COLORS[item.name] ?? "#64748b" }}
              />
              <span className="text-sm font-medium text-foreground">{item.name}</span>
            </div>
            <span className="text-sm font-semibold text-muted-foreground">{formatCurrency(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function getAlertStyles(tone: OperationAlert["tone"]) {
  switch (tone) {
    case "red":
      return {
        card: "border-rose-200 bg-rose-50/70 hover:bg-rose-100/80",
        badge: "border-rose-200 bg-rose-100 text-rose-700",
      };
    case "amber":
      return {
        card: "border-amber-200 bg-amber-50/70 hover:bg-amber-100/80",
        badge: "border-amber-200 bg-amber-100 text-amber-700",
      };
    case "blue":
      return {
        card: "border-sky-200 bg-sky-50/70 hover:bg-sky-100/80",
        badge: "border-sky-200 bg-sky-100 text-sky-700",
      };
    default:
      return {
        card: "border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80",
        badge: "border-emerald-200 bg-emerald-100 text-emerald-700",
      };
  }
}

function OperationAlertsPanel({ alerts }: { alerts: OperationAlert[] }) {
  return (
    <div className="space-y-3">
      {alerts.map((alert) => {
        const styles = getAlertStyles(alert.tone);
        return (
          <Link
            key={alert.id}
            href={alert.href}
            className={`block rounded-2xl border p-4 transition-colors ${styles.card}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">{alert.title}</p>
                <p className="text-xs leading-5 text-muted-foreground">{alert.description}</p>
              </div>
              <span className={`inline-flex min-w-[42px] justify-center rounded-full border px-2.5 py-1 text-xs font-bold ${styles.badge}`}>
                {alert.count}
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function AdvisorPerformanceChart({ data }: { data: AdvisorPerformanceDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no hay ventas del equipo para visualizar el rendimiento por asesor.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
              tickFormatter={formatCompactCurrency}
            />
            <YAxis
              type="category"
              dataKey="advisorName"
              width={110}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--foreground))", fontWeight: 600 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(37, 99, 235, 0.06)" }}
              formatter={(value: number | string | undefined) =>
                formatCurrency(typeof value === "number" ? value : Number(value ?? 0))
              }
              contentStyle={{
                borderRadius: "12px",
                border: "1px solid hsl(var(--border))",
                background: "hsl(var(--background))",
                boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
              }}
            />
            <Bar dataKey="totalSales" radius={[0, 10, 10, 0]} barSize={26} fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid gap-2">
        {data.map((item) => (
          <div
            key={item.advisorName}
            className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2"
          >
            <span className="text-sm font-medium text-foreground">{item.advisorName}</span>
            <span className="text-sm font-semibold text-muted-foreground">{formatCurrency(item.totalSales)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type AdvisorKpiTone = "commerce" | "pending" | "sales" | "commission";

function getAdvisorKpiStyles(tone: AdvisorKpiTone) {
  switch (tone) {
    case "commerce":
      return {
        card: "overflow-hidden border border-blue-200/70 bg-gradient-to-br from-blue-50 via-background to-background shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5",
        iconBox: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-100 text-blue-700",
        title: "text-xs sm:text-sm font-medium text-blue-900",
        value: "text-xl sm:text-2xl font-bold text-blue-800",
        subtitle: "mt-1 text-xs leading-5 text-blue-800/75",
      };
    case "pending":
      return {
        card: "overflow-hidden border border-amber-200/70 bg-gradient-to-br from-amber-50 via-background to-background shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5",
        iconBox: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-100 text-amber-700",
        title: "text-xs sm:text-sm font-medium text-amber-900",
        value: "text-xl sm:text-2xl font-bold text-amber-800",
        subtitle: "mt-1 text-xs leading-5 text-amber-800/75",
      };
    case "sales":
      return {
        card: "overflow-hidden border border-sky-200/70 bg-gradient-to-br from-sky-50 via-background to-background shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5",
        iconBox: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-100 text-sky-700",
        title: "text-xs sm:text-sm font-medium text-sky-900",
        value: "text-xl sm:text-2xl font-bold text-sky-800",
        subtitle: "mt-1 text-xs leading-5 text-sky-800/75",
      };
    case "commission":
      return {
        card: "overflow-hidden border border-violet-200/70 bg-gradient-to-br from-violet-50 via-background to-background shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5",
        iconBox: "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-100 text-violet-700",
        title: "text-xs sm:text-sm font-medium text-violet-900",
        value: "text-xl sm:text-2xl font-bold text-violet-800",
        subtitle: "mt-1 text-xs leading-5 text-violet-800/75",
      };
  }
}

export function OverviewContent({
  kpiData,
  chartData,
  recentSales,
  secondaryMetric,
  advisorDashboard,
  role,
  adminDashboard,
}: OverviewContentProps) {
  const advisorView = isAdvisorRole(role);

  if (!advisorView && adminDashboard) {
    const { summary, businessLineData, alerts } = adminDashboard;

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Link
            href="/commerces"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-colors hover:bg-muted/30 active:bg-muted/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Comercios Totales</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-foreground">{summary.totalCommerces}</div>
                <p className="text-xs leading-5 text-muted-foreground">
                  {summary.activeTransactingCommerces} activos transaccionando / {summary.onboardingCommerces} en onboarding
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link
            href="/sales"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-colors hover:bg-muted/30 active:bg-muted/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Operación en Trámite</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-primary">{summary.operationsInProgress}</div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Transacciones actualmente activas en validación, seguimiento o liquidación operativa.
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link
            href="/sales"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-colors hover:bg-muted/30 active:bg-muted/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Facturación Mensual</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-foreground">{formatCurrency(summary.monthlyBilling)}</div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Valor acumulado de las ventas radicadas durante el mes en curso.
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link
            href="/sales"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Card className="h-full transition-colors hover:bg-muted/30 active:bg-muted/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Dispositivos GPS</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-3xl font-bold text-emerald-600">{summary.gpsDevicesActive}</div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Operaciones con evidencia georreferenciada activa dentro del despliegue comercial.
                </p>
              </CardContent>
            </Card>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
          <Card className="lg:col-span-4 min-w-0 overflow-hidden">
            <CardHeader>
              <CardTitle>Ventas por Línea de Negocio</CardTitle>
              <p className="text-sm text-muted-foreground">
                Distribución del valor transaccional radicado durante el mes actual.
              </p>
            </CardHeader>
            <CardContent>
              <SalesByBusinessLineChart data={businessLineData} />
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:col-span-3">
            <Card className="min-w-0 overflow-hidden">
              <CardHeader>
                <CardTitle>Estados de Comercios</CardTitle>
              </CardHeader>
              <CardContent className="p-0 sm:p-6">
                <OverviewChart data={chartData} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Alertas de Operación / Cuellos de Botella</CardTitle>
              </CardHeader>
              <CardContent>
                <OperationAlertsPanel alerts={alerts} />
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Link
          href="/commerces"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className={getAdvisorKpiStyles("commerce").card}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className={getAdvisorKpiStyles("commerce").title}>
                {advisorDashboard?.kpis.commerceLabel ?? "Comercios"}
              </CardTitle>
              <div className={getAdvisorKpiStyles("commerce").iconBox}>
                <Building2 className="h-5 w-5 shrink-0" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className={getAdvisorKpiStyles("commerce").value}>
                {advisorDashboard?.kpis.commerceValue ?? kpiData.totalCommerces}
              </div>
              <p className={getAdvisorKpiStyles("commerce").subtitle}>
                {advisorDashboard?.isLeader
                  ? "Comercios registrados activos en la cartera del equipo."
                  : "Mis comercios registrados activos en mi cartera."}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link
          href="/commerces?status=PENDING"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className={getAdvisorKpiStyles("pending").card}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className={getAdvisorKpiStyles("pending").title}>
                {advisorDashboard?.kpis.pendingLabel ?? "Pendientes"}
              </CardTitle>
              <div className={getAdvisorKpiStyles("pending").iconBox}>
                <Clock className="h-5 w-5 shrink-0" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className={getAdvisorKpiStyles("pending").value}>
                {advisorDashboard?.kpis.pendingValue ?? kpiData.pendingCommerces}
              </div>
              <p className={getAdvisorKpiStyles("pending").subtitle}>
                Radicaciones pendientes por validar legal o documentalmente.
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link
          href={advisorView ? "/overview#ventas-mis-comercios" : "/sales"}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className={getAdvisorKpiStyles("sales").card}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className={getAdvisorKpiStyles("sales").title}>
                {advisorDashboard?.kpis.salesLabel ?? "Ventas"}
              </CardTitle>
              <div className={getAdvisorKpiStyles("sales").iconBox}>
                <DollarSign className="h-5 w-5 shrink-0" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className={getAdvisorKpiStyles("sales").value}>
                {advisorDashboard?.kpis.salesValue ?? kpiData.totalSales}
              </div>
              <p className={getAdvisorKpiStyles("sales").subtitle}>
                {advisorDashboard?.isLeader
                  ? "Valor total de ventas acumuladas del equipo comercial."
                  : "Valor total de mis ventas acumuladas del periodo."}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link
          href={secondaryMetric?.href ?? "/sales?gps=1"}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className={getAdvisorKpiStyles("commission").card}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
              <CardTitle className={getAdvisorKpiStyles("commission").title}>
                {advisorDashboard?.kpis.secondaryLabel ?? secondaryMetric?.label ?? "Con GPS"}
              </CardTitle>
              <div className={getAdvisorKpiStyles("commission").iconBox}>
                <Wallet className="h-5 w-5 shrink-0" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className={getAdvisorKpiStyles("commission").value}>
                {secondaryMetric?.value ?? kpiData.salesWithGpsEvidence}
              </div>
              <p className={getAdvisorKpiStyles("commission").subtitle}>
                {advisorDashboard?.isLeader
                  ? "Estimación de comisiones del equipo (10% sobre facturación)."
                  : secondaryMetric
                    ? "Estimación de mis comisiones del periodo."
                    : "Operaciones con evidencia georreferenciada registrada."}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-7 w-full min-w-0">
        <Card id="ventas-mis-comercios" className="lg:col-span-4 order-2 lg:order-1 min-w-0 overflow-hidden">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div className="space-y-1">
              <CardTitle>
                {advisorView ? advisorDashboard?.tableTitle ?? "Ventas de Mis Comercios" : "Ventas Recientes"}
              </CardTitle>
              {advisorDashboard?.isLeader ? (
                <p className="text-sm text-muted-foreground">
                  Comparativo visual del valor facturado por cada asesor del equipo comercial.
                </p>
              ) : null}
            </div>
            {advisorDashboard?.isLeader ? (
              <Button asChild size="sm" className="shrink-0 bg-violet-600 text-white hover:bg-violet-700 shadow-sm hover:shadow">
                <Link href={advisorDashboard.detailHref}>Ver Detalle de Comisiones</Link>
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="px-0 sm:px-6 min-w-0 overflow-hidden">
            {advisorDashboard?.isLeader ? (
              <AdvisorPerformanceChart data={advisorDashboard.teamPerformance} />
            ) : (
              <>
                <div className="px-4 sm:hidden space-y-3">
                  {recentSales.map((sale) => {
                    const dateLabel = formatDateLabel(sale.createdAt);
                    const valueLabel = `$${Number(sale.saleValue).toLocaleString("es-CO")}`;
                    return (
                      <div key={sale.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm text-muted-foreground">{dateLabel}</div>
                            <div className="mt-1 font-semibold text-foreground truncate">{sale.commerce?.businessName || "—"}</div>
                          </div>
                          <div className="shrink-0 text-sm font-semibold text-foreground">{valueLabel}</div>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                          <div className="min-w-0">
                            <div className="text-xs text-muted-foreground">Cliente</div>
                            <div className="truncate text-foreground">{sale.client?.fullName || "—"}</div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs text-muted-foreground">Producto</div>
                            <div className="truncate text-foreground">{sale.product?.name || "—"}</div>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <DeliveryEvidenceDialog sale={sale} />
                          <GpsEvidenceDialog evidences={sale.evidences} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden sm:block overflow-x-auto w-full">
                  <Table className="min-w-[600px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-4 sm:pl-2">Fecha</TableHead>
                        <TableHead>Comercio</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Producto</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead className="pr-4 sm:pr-2">Evidencia</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentSales.map((sale) => {
                        return (
                          <TableRow key={sale.id}>
                            <TableCell className="pl-4 sm:pl-2 whitespace-nowrap">{formatDateLabel(sale.createdAt)}</TableCell>
                            <TableCell className="font-medium whitespace-nowrap">{sale.commerce?.businessName}</TableCell>
                            <TableCell className="whitespace-nowrap">{sale.client?.fullName}</TableCell>
                            <TableCell className="whitespace-nowrap">{sale.product?.name}</TableCell>
                            <TableCell className="whitespace-nowrap">${Number(sale.saleValue).toLocaleString("es-CO")}</TableCell>
                            <TableCell className="pr-4 sm:pr-2 whitespace-nowrap">
                              <div className="flex gap-2">
                                <DeliveryEvidenceDialog sale={sale} />
                                <GpsEvidenceDialog evidences={sale.evidences} />
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 order-1 lg:order-2 min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>
              {advisorView ? advisorDashboard?.chartTitle ?? "Estados de Mis Radicaciones" : "Estados de Comercios"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 sm:p-6 w-full min-w-0 flex items-center justify-center">
            <OverviewChart data={chartData} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
