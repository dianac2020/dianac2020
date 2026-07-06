'use client'

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OverviewChart } from "@/components/dashboard/overview-chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { isAdvisorRole } from "@/lib/role-access";

type ChartDatum = {
  name: string;
  value: number;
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

type RecentSale = {
  id: string;
  createdAt: string | Date;
  saleValue: string | number;
  commerce: { businessName: string } | null;
  client: { fullName: string } | null;
  product: { name: string } | null;
  evidences: Array<{
    type: string;
    gpsLat: string | number | null;
    gpsLong: string | number | null;
  }>;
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
  role?: string | null;
}

export function OverviewContent({
  kpiData,
  chartData,
  recentSales,
  secondaryMetric,
  role,
}: OverviewContentProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Link
          href="/commerces"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className="transition-colors hover:bg-muted/30 active:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Comercios</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{kpiData.totalCommerces}</div>
            </CardContent>
          </Card>
        </Link>
        <Link
          href="/commerces?status=PENDING"
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className="transition-colors hover:bg-muted/30 active:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Pendientes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-primary">{kpiData.pendingCommerces}</div>
            </CardContent>
          </Card>
        </Link>
        <Link
          href={isAdvisorRole(role) ? "/overview#ventas-mis-comercios" : "/sales"}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className="transition-colors hover:bg-muted/30 active:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">Ventas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold">{kpiData.totalSales}</div>
            </CardContent>
          </Card>
        </Link>
        <Link
          href={secondaryMetric?.href ?? "/sales?gps=1"}
          className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl"
        >
          <Card className="transition-colors hover:bg-muted/30 active:bg-muted/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                {secondaryMetric?.label ?? "Con GPS"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold text-emerald-600">
                {secondaryMetric?.value ?? kpiData.salesWithGpsEvidence}
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-7 w-full min-w-0">
        <Card id="ventas-mis-comercios" className="lg:col-span-4 order-2 lg:order-1 min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>
              {isAdvisorRole(role) ? "Ventas de Mis Comercios" : "Ventas Recientes"}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0 sm:px-6 min-w-0 overflow-hidden">
            <div className="px-4 sm:hidden space-y-3">
              {recentSales.map((sale) => {
                const hasDelivery = sale.evidences?.some((e) => e.type === "PRODUCT_DELIVERY_PHOTO");
                const hasGps = sale.evidences?.some(
                  (e) => e.type === "PRODUCT_DELIVERY_PHOTO" && e.gpsLat != null && e.gpsLong != null
                );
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
                      <Badge variant={hasDelivery ? "default" : "outline"} className={hasDelivery ? "" : "text-muted-foreground"}>
                        Entrega
                      </Badge>
                      <Badge
                        variant={hasGps ? "default" : "outline"}
                        className={hasGps ? "bg-emerald-600 hover:bg-emerald-700" : "text-muted-foreground"}
                      >
                        GPS
                      </Badge>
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
                    const hasDelivery = sale.evidences?.some((e) => e.type === "PRODUCT_DELIVERY_PHOTO");
                    const hasGps = sale.evidences?.some(
                      (e) => e.type === "PRODUCT_DELIVERY_PHOTO" && e.gpsLat != null && e.gpsLong != null
                    );
                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="pl-4 sm:pl-2 whitespace-nowrap">{formatDateLabel(sale.createdAt)}</TableCell>
                        <TableCell className="font-medium whitespace-nowrap">{sale.commerce?.businessName}</TableCell>
                        <TableCell className="whitespace-nowrap">{sale.client?.fullName}</TableCell>
                        <TableCell className="whitespace-nowrap">{sale.product?.name}</TableCell>
                        <TableCell className="whitespace-nowrap">${Number(sale.saleValue).toLocaleString("es-CO")}</TableCell>
                        <TableCell className="pr-4 sm:pr-2 whitespace-nowrap">
                          <div className="flex gap-2">
                            <Badge variant={hasDelivery ? "default" : "outline"} className={hasDelivery ? "" : "text-muted-foreground"}>
                              Entrega
                            </Badge>
                            <Badge
                              variant={hasGps ? "default" : "outline"}
                              className={hasGps ? "bg-emerald-600 hover:bg-emerald-700" : "text-muted-foreground"}
                            >
                              GPS
                            </Badge>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 order-1 lg:order-2 min-w-0 overflow-hidden">
          <CardHeader>
            <CardTitle>
              {isAdvisorRole(role) ? "Estados de Mis Radicaciones" : "Estados de Comercios"}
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
