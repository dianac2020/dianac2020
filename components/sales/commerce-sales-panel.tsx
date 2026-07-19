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

type CommerceSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
  paymentStatus: string;
  paymentScheduledAt: string | null;
  paymentPaidAt: string | null;
  client: {
    fullName: string;
    cc: string;
    address: string | null;
    phone: string | null;
    email: string | null;
    contractAccount: string | null;
  };
  product: {
    name: string;
  } | null;
  lineItems: Array<{
    id: string;
    businessLine: string;
    description: string;
    quantity: number;
    unitValue: number;
    totalValue: number;
  }>;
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

function getCommerceProcessLabel(paymentStatus: string) {
  switch (paymentStatus) {
    case "Pagada":
    case "Pago registrado / Conciliado":
      return "Pagada";
    case "Pendiente de Transferencia":
    case "Pendiente de transferencia":
    case "Liquidación Interna":
    case "Liquidación interna realizada":
      return "En Liquidación";
    default:
      return "Enviada";
  }
}

function getCompletedTrace(trace: ReturnType<typeof getSalePortfolioTrace>) {
  return trace.filter((step) => step.done);
}

function buildPurchaseSummary(sale: CommerceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems
      .map((item) => `${item.quantity} x ${item.description}`)
      .join(" | ");
  }

  if (sale.product?.name) {
    return sale.serial ? `${sale.product.name} | Serial: ${sale.serial}` : sale.product.name;
  }

  return "Sin detalle registrado";
}

function getEvidenceHref(evidence: { id?: string } | null) {
  return evidence?.id ? `/api/sale-evidences/${evidence.id}` : null;
}

export function CommerceSalesPanel({
  commerceName,
  commerceId,
  sales,
}: {
  commerceName: string;
  commerceId: string;
  sales: CommerceSale[];
}) {
  const now = new Date();
  const currentMonthSales = sales.filter((sale) => {
    const saleDate = new Date(sale.createdAt);
    return saleDate.getUTCFullYear() === now.getUTCFullYear() && saleDate.getUTCMonth() === now.getUTCMonth();
  });
  const monthlySalesCount = currentMonthSales.length;
  const monthlyAmount = currentMonthSales.reduce((sum, sale) => sum + sale.saleValue, 0);
  const portfolioPending = sales
    .filter((sale) => !["Pagada", "Pago registrado / Conciliado"].includes(sale.paymentStatus))
    .reduce((sum, sale) => sum + sale.saleValue, 0);

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="space-y-5 p-6">
          <div className="space-y-3">
            <Badge variant="secondary">Comercio aliado</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Portal de Comercio Aliado</h2>
              <p className="mt-1 text-lg font-medium text-foreground">Bienvenido, {commerceName}</p>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Radique ventas, cargue soportes obligatorios y consulte el historial operativo del comercio en un solo lugar.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Ventas del Mes</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-3xl font-bold text-foreground">{monthlySalesCount}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Monto Acumulado</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-foreground">{formatCurrency(monthlyAmount)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Estado de Cartera</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-amber-600">{formatCurrency(portfolioPending)}</div>
                <p className="mt-1 text-xs text-muted-foreground">Saldo pendiente por transferir</p>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <SaleForm role="COMERCIO" commerceId={commerceId} commerces={[]} />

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
                        <Badge variant="outline">{buildPurchaseSummary(sale)}</Badge>
                        <Badge variant="outline" className={getToneClasses(status.tone)}>
                          {getCommerceProcessLabel(sale.paymentStatus)}
                        </Badge>
                        <Badge variant="secondary">
                          Cuenta Contrato: {sale.client.contractAccount?.trim() || "No registrada"}
                        </Badge>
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
                        {getEvidenceHref(supports.clientIdPhoto) && (
                          <a
                            href={getEvidenceHref(supports.clientIdPhoto) || "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Documento cliente
                          </a>
                        )}
                        {getEvidenceHref(supports.productPhoto) && (
                          <a
                            href={getEvidenceHref(supports.productPhoto) || "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-primary hover:underline"
                          >
                            Soporte de entrega
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[1280px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[150px]">Fecha / Hora</TableHead>
                      <TableHead className="min-w-[180px]">Cliente</TableHead>
                      <TableHead className="min-w-[140px]">Cédula</TableHead>
                      <TableHead className="min-w-[160px]">Cuenta Contrato</TableHead>
                      <TableHead className="min-w-[280px]">Resumen de Compra</TableHead>
                      <TableHead className="min-w-[140px]">Valor Total</TableHead>
                      <TableHead className="min-w-[90px] text-center">Cuotas</TableHead>
                      <TableHead className="min-w-[160px]">Soportes</TableHead>
                      <TableHead className="min-w-[220px]">Estado</TableHead>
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
                          <TableCell className="whitespace-nowrap align-middle py-4">
                            {formatDate(sale.createdAt)}
                          </TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="font-medium text-foreground">{sale.client.fullName}</div>
                          </TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="font-medium text-foreground">{sale.client.cc}</div>
                          </TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="font-medium text-foreground">
                              {sale.client.contractAccount?.trim() || "No registrada"}
                            </div>
                          </TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="font-medium text-foreground">{buildPurchaseSummary(sale)}</div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap align-middle py-4 font-semibold">
                            {formatCurrency(sale.saleValue)}
                          </TableCell>
                          <TableCell className="align-middle py-4 text-center">{sale.installments}</TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="flex flex-col gap-1 text-sm">
                              {supports.clientIdPhoto && (
                                <a
                                  href={getEvidenceHref(supports.clientIdPhoto) || "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  Documento cliente
                                </a>
                              )}
                              {supports.productPhoto && (
                                <a
                                  href={getEvidenceHref(supports.productPhoto) || "#"}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  Soporte entrega
                                </a>
                              )}
                              {!supports.clientIdPhoto && !supports.productPhoto && (
                                <span className="text-muted-foreground">Sin soportes</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="align-middle py-4">
                            <div className="flex items-center gap-3">
                              <Badge variant="outline" className={getToneClasses(status.tone)}>
                                {getCommerceProcessLabel(sale.paymentStatus)}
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
