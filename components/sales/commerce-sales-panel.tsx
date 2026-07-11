import { SaleForm } from "@/components/sales/sale-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";
import {
  DialogClose,
  Dialog,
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
import { getSalePortfolioStatus, getSalePortfolioTrace, getSaleSupportSummary } from "@/lib/ally-sales";

type ProductOption = {
  id: string;
  name: string;
  requiresSerial: boolean;
};

type CommerceSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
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

function getCompletedTrace(trace: ReturnType<typeof getSalePortfolioTrace>) {
  return trace.filter((step) => step.done);
}

export function CommerceSalesPanel({
  commerceName,
  commerceId,
  products,
  sales,
}: {
  commerceName: string;
  commerceId: string;
  products: ProductOption[];
  sales: CommerceSale[];
}) {
  const totalValue = sales.reduce((sum, sale) => sum + sale.saleValue, 0);
  const queuedForPortfolio = sales.filter(
    (sale) => getSalePortfolioStatus(sale.evidences, Boolean(sale.client)).tone === "success",
  ).length;

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            <Badge variant="secondary">Comercio aliado</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Panel de Registro de Ventas</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Registra solicitudes de venta del negocio, carga los soportes exigidos y consulta el historial
                exclusivo del comercio en un solo lugar.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background/80 p-4 text-sm">
              <div className="text-muted-foreground">Comercio autenticado</div>
              <div className="mt-1 text-lg font-semibold text-foreground">{commerceName}</div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Ventas registradas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-foreground">{sales.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Valor acumulado</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{formatCurrency(totalValue)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">En cola de cartera</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-emerald-600">{queuedForPortfolio}</div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <SaleForm
        role="COMERCIO"
        commerceId={commerceId}
        products={products}
        commerces={[]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Historial del comercio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {sales.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aun no hay ventas cargadas para este comercio.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {sales.map((sale) => {
                  const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                  const supports = getSaleSupportSummary(sale.evidences);
                  const completedTrace = getCompletedTrace(
                    getSalePortfolioTrace(sale.evidences, Boolean(sale.client)),
                  );

                  return (
                    <div key={sale.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm text-muted-foreground">{formatDate(sale.createdAt)}</div>
                          <div className="mt-1 font-semibold text-foreground">{sale.client.fullName}</div>
                          <div className="text-sm text-muted-foreground">CC {sale.client.cc}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-foreground">{formatCurrency(sale.saleValue)}</div>
                          <div className="text-sm text-muted-foreground">{sale.installments} cuotas</div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Badge variant="outline">{sale.product.name}</Badge>
                        <Badge variant="outline" className={getToneClasses(status.tone)}>
                          {status.label}
                        </Badge>
                        {sale.serial && <Badge variant="secondary">Serial: {sale.serial}</Badge>}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-3 py-3">
                        <div>
                          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Estado actual
                          </div>
                          <Badge variant="outline" className={`mt-2 ${getToneClasses(status.tone)}`}>
                            {status.label}
                          </Badge>
                        </div>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button type="button" variant="ghost" className="text-primary hover:text-primary">
                              Ver detalle
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-lg">
                            <DialogHeader>
                              <DialogTitle>Trazabilidad de la venta</DialogTitle>
                              <DialogDescription>{status.description}</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-3">
                              <div className="rounded-xl border border-border bg-muted/20 p-4">
                                <p className="text-sm font-medium text-foreground">Estado actual</p>
                                <Badge variant="outline" className={`mt-2 ${getToneClasses(status.tone)}`}>
                                  {status.label}
                                </Badge>
                              </div>
                              <div className="rounded-xl border border-border bg-background p-4">
                                <p className="text-sm font-medium text-foreground">
                                  Checklist completado
                                </p>
                                <div className="mt-3 space-y-2">
                                  {completedTrace.map((step) => (
                                    <div
                                      key={step.label}
                                      className="flex items-center rounded-lg border border-border px-4 py-3"
                                    >
                                      <CheckCircle2 className="mr-3 h-6 w-6 shrink-0 text-green-500" />
                                      <span className="text-base font-medium text-slate-700">{step.label}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <DialogFooter>
                              <DialogClose asChild>
                                <Button type="button">Entendido</Button>
                              </DialogClose>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-sm">
                        {supports.clientIdPhoto && (
                          <a
                            href={supports.clientIdPhoto.id ? `/api/sale-evidences/${supports.clientIdPhoto.id}` : supports.clientIdPhoto.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Ver foto de cedula
                          </a>
                        )}
                        {supports.productPhoto && (
                          <a
                            href={supports.productPhoto.id ? `/api/sale-evidences/${supports.productPhoto.id}` : supports.productPhoto.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Ver foto de producto
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[980px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Cuotas</TableHead>
                      <TableHead>Soportes</TableHead>
                      <TableHead>Trazabilidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.map((sale) => {
                      const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                      const supports = getSaleSupportSummary(sale.evidences);
                      const completedTrace = getCompletedTrace(
                        getSalePortfolioTrace(sale.evidences, Boolean(sale.client)),
                      );

                      return (
                        <TableRow key={sale.id}>
                          <TableCell className="whitespace-nowrap">{formatDate(sale.createdAt)}</TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{sale.client.fullName}</div>
                            <div className="text-sm text-muted-foreground">CC {sale.client.cc}</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{sale.product.name}</div>
                            {sale.serial && <div className="text-sm text-muted-foreground">Serial: {sale.serial}</div>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{formatCurrency(sale.saleValue)}</TableCell>
                          <TableCell>{sale.installments}</TableCell>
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
                          <TableCell className="min-w-[270px]">
                            <div className="flex items-center gap-3">
                              <Badge variant="outline" className={getToneClasses(status.tone)}>
                                {status.label}
                              </Badge>
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium text-xs px-3 py-1.5 rounded-lg border border-slate-200 transition-all active:scale-95"
                                  >
                                    Ver checklist
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-lg">
                                  <DialogHeader>
                                    <DialogTitle>Trazabilidad de la venta</DialogTitle>
                                    <DialogDescription>{status.description}</DialogDescription>
                                  </DialogHeader>
                                  <div className="space-y-3">
                                    <div className="rounded-xl border border-border bg-muted/20 p-4">
                                      <p className="text-sm font-medium text-foreground">Estado actual</p>
                                      <Badge variant="outline" className={`mt-2 ${getToneClasses(status.tone)}`}>
                                        {status.label}
                                      </Badge>
                                    </div>
                                    <div className="rounded-xl border border-border bg-background p-4">
                                      <p className="text-sm font-medium text-foreground">
                                        Checklist completado
                                      </p>
                                      <div className="mt-3 space-y-2">
                                        {completedTrace.map((step) => (
                                          <div
                                            key={step.label}
                                            className="flex items-center rounded-lg border border-border px-4 py-3"
                                          >
                                            <CheckCircle2 className="mr-3 h-6 w-6 shrink-0 text-green-500" />
                                            <span className="text-base font-medium text-slate-700">{step.label}</span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                  <DialogFooter>
                                    <DialogClose asChild>
                                      <Button type="button">Entendido</Button>
                                    </DialogClose>
                                  </DialogFooter>
                                </DialogContent>
                              </Dialog>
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
    </div>
  );
}
