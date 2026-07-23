"use client";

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
import {
  getSalePortfolioStatus,
  getSalePortfolioTrace,
  getSaleSupportLinks,
} from "@/lib/ally-sales";
import type { CommerceSale } from "@/lib/commerce-sales";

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

function getSaleDisplayCode(sale: CommerceSale) {
  return sale.operationCode?.trim() || "Sin ID";
}

function buildPurchaseSummary(sale: CommerceSale) {
  if (sale.lineItems.length > 0) {
    const lineItemsSummary = sale.lineItems
      .map((item) => `${item.quantity} x ${item.description}`)
      .join(" | ");

    return sale.serial ? `${lineItemsSummary} | Serial: ${sale.serial}` : lineItemsSummary;
  }

  if (sale.product?.name) {
    return sale.serial ? `${sale.product.name} | Serial: ${sale.serial}` : sale.product.name;
  }

  return "Sin detalle registrado";
}

function getEvidenceHref(evidence: { id?: string } | null) {
  return evidence?.id ? `/api/sale-evidences/${evidence.id}` : null;
}

function renderSupportLinks(sale: CommerceSale, emptyClassName = "text-muted-foreground") {
  const supportLinks = getSaleSupportLinks(sale.evidences);
  if (supportLinks.length === 0) {
    return <span className={emptyClassName}>Sin soportes</span>;
  }

  return supportLinks.map((support) => {
    const href = getEvidenceHref(support.evidence);
    if (!href) {
      return null;
    }

    return (
      <a
        key={`${sale.id}-${support.key}`}
        href={href}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-primary hover:underline"
      >
        {support.label}
      </a>
    );
  });
}

export function CommerceSalesHistory({
  sales,
  title = "Mis ventas",
  description = "Consulte el historial completo de radicaciones y soportes del comercio.",
}: {
  sales: CommerceSale[];
  title?: string;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{description}</p>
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
                const completedTrace = getCompletedTrace(
                  getSalePortfolioTrace(sale.evidences, Boolean(sale.client)),
                );

                return (
                  <div key={sale.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          ID Venta: {getSaleDisplayCode(sale)}
                        </div>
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
                              <p className="text-sm font-medium text-foreground">Checklist completado</p>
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

                    <div className="mt-4 grid gap-3 rounded-xl border border-border bg-muted/10 p-3 text-sm sm:grid-cols-2">
                      <div>
                        <div className="text-xs uppercase tracking-wide text-muted-foreground">Valor Total</div>
                        <div className="font-semibold text-foreground">{formatCurrency(sale.saleValue)}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-wide text-muted-foreground">
                          Valor de Descuento Automático
                        </div>
                        <div className="font-semibold text-foreground">
                          {formatCurrency(sale.automaticDiscountValue)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-wide text-muted-foreground">IVA del Descuento</div>
                        <div className="font-semibold text-foreground">{formatCurrency(sale.discountVatValue)}</div>
                      </div>
                      <div>
                        <div className="text-xs uppercase tracking-wide text-muted-foreground">Valor Neto a Recibir</div>
                        <div className="font-semibold text-foreground">{formatCurrency(sale.netReceiveValue)}</div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 text-sm">
                      {renderSupportLinks(sale)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-border sm:block">
              <Table className="min-w-[2060px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-20 min-w-[120px] bg-background">ID Venta</TableHead>
                    <TableHead className="min-w-[150px]">Fecha / Hora</TableHead>
                    <TableHead className="min-w-[180px]">Cliente</TableHead>
                    <TableHead className="min-w-[140px]">Cédula</TableHead>
                    <TableHead className="min-w-[160px]">Cuenta Contrato</TableHead>
                    <TableHead className="min-w-[280px]">Resumen de Compra</TableHead>
                    <TableHead className="min-w-[280px]">Soportes</TableHead>
                    <TableHead className="min-w-[160px]">Valor Total</TableHead>
                    <TableHead className="min-w-[190px]">Valor de Descuento Automático</TableHead>
                    <TableHead className="min-w-[170px]">IVA del Descuento</TableHead>
                    <TableHead className="min-w-[170px]">Valor Neto a Recibir</TableHead>
                    <TableHead className="min-w-[90px] text-center">Cuotas</TableHead>
                    <TableHead className="min-w-[220px]">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => {
                    const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                    const completedTrace = getCompletedTrace(
                      getSalePortfolioTrace(sale.evidences, Boolean(sale.client)),
                    );

                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="sticky left-0 z-10 whitespace-nowrap bg-background align-middle py-4 font-semibold text-foreground">
                          {getSaleDisplayCode(sale)}
                        </TableCell>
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
                        <TableCell className="align-middle py-4">
                          <div className="flex flex-col gap-1 text-sm">{renderSupportLinks(sale)}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap align-middle py-4 font-semibold">
                          {formatCurrency(sale.saleValue)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap align-middle py-4 font-semibold">
                          {formatCurrency(sale.automaticDiscountValue)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap align-middle py-4 font-semibold">
                          {formatCurrency(sale.discountVatValue)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap align-middle py-4 font-semibold text-emerald-700">
                          {formatCurrency(sale.netReceiveValue)}
                        </TableCell>
                        <TableCell className="align-middle py-4 text-center">{sale.installments}</TableCell>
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
                                  className="h-auto rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 transition-all hover:bg-slate-200 active:scale-95"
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
                                    <p className="text-sm font-medium text-foreground">Checklist completado</p>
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
  );
}
