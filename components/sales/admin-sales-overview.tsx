import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Check, Circle, Dot } from "lucide-react";
import { getSalePortfolioStatus, getSalePortfolioTrace, getSaleSupportSummary } from "@/lib/ally-sales";

type AdminSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
  commerce: {
    businessName: string;
    nit: string;
  };
  client: {
    fullName: string;
    cc: string;
  };
  product: {
    name: string;
  };
  evidences: Array<{
    id: string;
    type: string;
    url: string;
    gpsLat: number | null;
    gpsLong: number | null;
  }>;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

function getToneClasses(tone: "success" | "warning") {
  return tone === "success"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

function getStatusBadgeClasses(tone: "success" | "warning") {
  return `${getToneClasses(tone)} px-2.5 py-1 rounded-full text-xs font-medium`;
}

type TimelineStep = {
  label: string;
  done: boolean;
  isCurrent: boolean;
  timestampLabel: string;
};

function buildTimelineSteps(sale: AdminSale) {
  const trace = getSalePortfolioTrace(sale.evidences, Boolean(sale.client));
  const currentStatus = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
  const currentIndex =
    trace.findIndex((step) => step.label === currentStatus.label || currentStatus.label.includes(step.label)) >= 0
      ? trace.findIndex((step) => step.label === currentStatus.label || currentStatus.label.includes(step.label))
      : trace.findLastIndex((step) => step.done);

  return trace.map((step, index): TimelineStep => {
    const isCompleted = step.done && index < currentIndex;
    const isCurrent = index === currentIndex;

    return {
      label: step.label,
      done: isCompleted,
      isCurrent,
      timestampLabel: step.done || isCurrent ? formatDate(sale.createdAt) : "Pendiente de actualización",
    };
  });
}

function PortfolioTimelineDialog({
  sale,
  status,
}: {
  sale: AdminSale;
  status: ReturnType<typeof getSalePortfolioStatus>;
}) {
  const timelineSteps = buildTimelineSteps(sale);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="h-auto whitespace-nowrap text-sky-600 hover:text-sky-700 font-medium text-xs bg-sky-50 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg transition-all"
        >
          Ver Línea de Tiempo
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Historial y Trazabilidad de Cartera</DialogTitle>
          <DialogDescription>
            Revise la secuencia operativa de la venta y el punto exacto en el que se encuentra actualmente.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{sale.commerce.businessName}</p>
            <p className="text-xs text-muted-foreground">NIT {sale.commerce.nit}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cliente</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{sale.client.fullName}</p>
            <p className="text-xs text-muted-foreground">CC {sale.client.cc}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Producto</p>
            <p className="mt-1 text-sm text-foreground">{sale.product.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Estado actual</p>
            <Badge variant="outline" className={getStatusBadgeClasses(status.tone)}>
              {status.label}
            </Badge>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{status.description}</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-5">
          <div className="space-y-5">
            {timelineSteps.map((step, index) => (
              <div key={step.label} className="relative flex gap-4">
                {index < timelineSteps.length - 1 && (
                  <div className="absolute left-[15px] top-9 h-[calc(100%+12px)] w-px bg-slate-200" />
                )}

                <div className="relative z-10 mt-0.5">
                  {step.done ? (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-4 ring-emerald-50">
                      <Check className="h-4 w-4" />
                    </div>
                  ) : step.isCurrent ? (
                    <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 text-sky-600 ring-4 ring-sky-50">
                      <Dot className="h-6 w-6" />
                      <span className="absolute inline-flex h-8 w-8 animate-ping rounded-full bg-sky-200/70" />
                    </div>
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-400 ring-4 ring-slate-50">
                      <Circle className="h-4 w-4" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 pb-2">
                  <p
                    className={`text-sm font-semibold ${
                      step.done
                        ? "text-emerald-700"
                        : step.isCurrent
                          ? "text-sky-700"
                          : "text-slate-500"
                    }`}
                  >
                    {step.label}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{step.timestampLabel}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button">Entendido</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminSalesOverview({
  sales,
  viewerRole,
}: {
  sales: AdminSale[];
  viewerRole: string;
}) {
  const totalValue = sales.reduce((sum, sale) => sum + sale.saleValue, 0);
  const uniqueCommerces = new Set(sales.map((sale) => sale.commerce.businessName)).size;
  const queuedForPortfolio = sales.filter(
    (sale) => getSalePortfolioStatus(sale.evidences, Boolean(sale.client)).tone === "success",
  ).length;

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            <Badge variant="secondary">{viewerRole === "ADMIN" ? "Administrador" : "Operación"}</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Vista Administrador del Comercio Aliado</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Supervisa todas las ventas registradas por los comercios aliados, valida soportes y consulta la
                trazabilidad antes de su gestión en cartera.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Ventas globales</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{sales.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Comercios activos</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{uniqueCommerces}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Valor total financiado</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{formatCurrency(totalValue)}</div>
                <div className="mt-1 text-sm text-emerald-600">{queuedForPortfolio} en cola de cartera</div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Operación global por comercio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {sales.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aun no hay ventas registradas por comercios aliados en este entorno.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {sales.map((sale) => {
                  const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                  const supports = getSaleSupportSummary(sale.evidences);

                  return (
                    <div key={sale.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm text-muted-foreground">{formatDate(sale.createdAt)}</div>
                          <div className="mt-1 font-semibold text-foreground">{sale.commerce.businessName}</div>
                          <div className="text-sm text-muted-foreground">NIT {sale.commerce.nit}</div>
                        </div>
                        <Badge variant="outline" className={getToneClasses(status.tone)}>
                          {status.label}
                        </Badge>
                      </div>

                      <div className="mt-3 grid gap-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Cliente: </span>
                          <span className="font-medium text-foreground">{sale.client.fullName}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Cédula: </span>
                          <span className="text-foreground">{sale.client.cc}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Monto: </span>
                          <span className="font-medium text-foreground">{formatCurrency(sale.saleValue)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Cuotas: </span>
                          <span className="text-foreground">{sale.installments}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Producto: </span>
                          <span className="text-foreground">{sale.product.name}</span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3 py-3">
                        <div>
                          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Flujo de cartera
                          </div>
                          <Badge variant="outline" className={`mt-2 ${getStatusBadgeClasses(status.tone)}`}>
                            {status.label}
                          </Badge>
                        </div>
                        <PortfolioTimelineDialog sale={sale} status={status} />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-sm">
                        {supports.clientIdPhoto && (
                          <a
                            href={supports.clientIdPhoto.id ? `/api/sale-evidences/${supports.clientIdPhoto.id}` : supports.clientIdPhoto.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Foto de cedula
                          </a>
                        )}
                        {supports.productPhoto && (
                          <a
                            href={supports.productPhoto.id ? `/api/sale-evidences/${supports.productPhoto.id}` : supports.productPhoto.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Foto de producto
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[1380px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Comercio</TableHead>
                      <TableHead>Cliente financiado</TableHead>
                      <TableHead>Monto</TableHead>
                      <TableHead>Cuotas</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead>Soportes</TableHead>
                      <TableHead>Flujo de cartera</TableHead>
                      <TableHead>Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.map((sale) => {
                      const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                      const supports = getSaleSupportSummary(sale.evidences);

                      return (
                        <TableRow key={sale.id}>
                          <TableCell className="whitespace-nowrap">{formatDate(sale.createdAt)}</TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{sale.commerce.businessName}</div>
                            <div className="text-sm text-muted-foreground">NIT {sale.commerce.nit}</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{sale.client.fullName}</div>
                            <div className="text-sm text-muted-foreground">CC {sale.client.cc}</div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{formatCurrency(sale.saleValue)}</TableCell>
                          <TableCell>{sale.installments}</TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{sale.product.name}</div>
                            {sale.serial && <div className="text-sm text-muted-foreground">Serial: {sale.serial}</div>}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1 text-sm">
                              {supports.clientIdPhoto && (
                                <a
                                  href={supports.clientIdPhoto.id ? `/api/sale-evidences/${supports.clientIdPhoto.id}` : supports.clientIdPhoto.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  Foto de cedula
                                </a>
                              )}
                              {supports.productPhoto && (
                                <a
                                  href={supports.productPhoto.id ? `/api/sale-evidences/${supports.productPhoto.id}` : supports.productPhoto.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  Foto de producto
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="min-w-[220px] align-middle">
                            <div className="flex items-center">
                              <Badge variant="outline" className={getStatusBadgeClasses(status.tone)}>
                                {status.label}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap align-middle">
                            <PortfolioTimelineDialog sale={sale} status={status} />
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
    </div>
  );
}
