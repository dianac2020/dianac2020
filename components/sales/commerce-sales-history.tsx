"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import {
  getBusinessLineBadgeClassName,
  getFinancialEntityLabel,
  type FinancialEntityFilterOption,
} from "@/lib/financial-entities";
import type { CommerceSale, CommerceSalesPagination } from "@/lib/commerce-sales";
import { toast } from "sonner";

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

function formatDateParts(value: string) {
  const date = new Date(value);

  return {
    date: new Intl.DateTimeFormat("es-CO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "America/Bogota",
    }).format(date),
    time: new Intl.DateTimeFormat("es-CO", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "America/Bogota",
    }).format(date),
  };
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

function getBusinessLineBadgeLabel(value: string | null | undefined) {
  const normalizedValue = value?.trim().toLowerCase() || "";

  if (normalizedValue.includes("tecnolog")) {
    return "Tecnología";
  }

  if (normalizedValue.includes("electro")) {
    return "Electrodomésticos";
  }

  if (normalizedValue.includes("constru")) {
    return "Construcción";
  }

  if (normalizedValue.includes("movil")) {
    return "Movilidad";
  }

  return value?.trim() || "General";
}

function getBusinessLineBadgeClasses(businessLine: string) {
  const label = getBusinessLineBadgeLabel(businessLine);

  switch (label) {
    case "Tecnología":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "Electrodomésticos":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "Construcción":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "Movilidad":
      return "border-violet-200 bg-violet-50 text-violet-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

function buildPurchaseSummaryItems(sale: CommerceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems.map((item) => {
      const details = [
        `Cant. ${item.quantity}`,
        item.reference?.trim() ? `Ref. ${item.reference.trim()}` : null,
        item.itemIdentifier?.trim()
          ? `${item.itemIdentifierLabel?.trim() || "Serial"}: ${item.itemIdentifier.trim()}`
          : null,
      ].filter(Boolean);

      return {
        key: item.id,
        businessLine: getBusinessLineBadgeLabel(item.businessLine),
        description: item.description.trim() || "Producto sin descripción",
        details: details.join(" • "),
      };
    });
  }

  if (sale.product?.name) {
    return [
      {
        key: `${sale.id}-product`,
        businessLine: "General",
        description: sale.product.name,
        details: sale.serial?.trim() ? `Serial: ${sale.serial.trim()}` : "",
      },
    ];
  }

  return [
    {
      key: `${sale.id}-empty`,
      businessLine: "General",
      description: "Sin detalle registrado",
      details: "",
    },
  ];
}

function renderPurchaseSummary(sale: CommerceSale) {
  const items = buildPurchaseSummaryItems(sale);

  return (
    <ul className="flex w-full flex-col gap-2">
      {items.map((item) => (
        <li
          key={item.key}
          className="w-full max-w-full overflow-hidden rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
        >
          <div className="flex flex-col gap-1">
            <Badge
              variant="outline"
              className={getBusinessLineBadgeClassName(item.businessLine)}
            >
              {item.businessLine}
            </Badge>
            <div className="break-words text-sm font-medium leading-5 text-slate-900">
              {item.description}
            </div>
          </div>
          {item.details ? (
            <div className="mt-1 break-words text-xs leading-4 text-gray-500">{item.details}</div>
          ) : null}
        </li>
      ))}
    </ul>
  );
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
        key={`${sale.id}-${support.uniqueKey}`}
        href={href}
        target="_blank"
        rel="noreferrer"
        className="block break-words whitespace-normal text-xs font-medium leading-4 text-primary hover:underline"
      >
        {support.label}
      </a>
    );
  });
}

function formatFileStamp(date = new Date()) {
  const pad = (value: number) => value.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

type CommerceSalesHistoryFilters = {
  applied: { financialEntity: string; page: number; pageSize: number };
  options: { financialEntities: Array<{ value: string; label: string }> };
};

type CommerceSaleExportRow = Record<string, string | number>;

export function CommerceSalesHistory({
  sales,
  pagination,
  filters,
  exportRows,
  title = "Mis ventas",
  description = "Consulte el historial completo de radicaciones y soportes del comercio.",
}: {
  sales: CommerceSale[];
  pagination: CommerceSalesPagination;
  filters?: CommerceSalesHistoryFilters;
  exportRows?: CommerceSaleExportRow[];
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentFinancialEntity =
    filters?.applied.financialEntity || searchParams?.get("financialEntity") || "ALL";

  const resolvedFinancialEntityOptions: Array<{ value: string; label: string }> =
    filters?.options.financialEntities && filters.options.financialEntities.length > 0
      ? filters.options.financialEntities
      : [{ value: "ALL", label: "Todas" } satisfies FinancialEntityFilterOption];

  function buildNextPageParams(updates: Record<string, string | null | undefined>) {
    const nextParams = new URLSearchParams(searchParams?.toString() ?? "");
    Object.entries(updates).forEach(([key, value]) => {
      if (value == null || value === "") {
        nextParams.delete(key);
        return;
      }
      nextParams.set(key, value);
    });
    return nextParams;
  }

  function handleFinancialEntityChange(value: string) {
    const nextParams = buildNextPageParams({
      financialEntity: value && value !== "ALL" ? value : null,
      page: null,
    });
    const queryString = nextParams.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  }

  function handleExportGeneralReport() {
    try {
      const rows = exportRows ?? [];

      if (rows.length === 0) {
        toast.warning("No hay ventas para exportar con los filtros actuales.");
        return;
      }

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet["!cols"] = Object.keys(rows[0]).map((header) => ({
        wch: Math.min(40, Math.max(14, header.length + 4)),
      }));
      XLSX.utils.book_append_sheet(workbook, worksheet, "Ventas");
      XLSX.writeFile(workbook, `reporte-mis-ventas-${formatFileStamp()}.xlsx`);
      toast.success("Reporte exportado correctamente.");
    } catch (error) {
      console.error(error);
      toast.error("No se pudo exportar el reporte. Inténtelo de nuevo.");
    }
  }

  return (
    <Card>
      <CardHeader className="gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          <Button
            type="button"
            variant="default"
            className="bg-sky-600 text-white hover:bg-sky-700"
            onClick={handleExportGeneralReport}
          >
            Exportar Reporte General
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="commerce-financial-entity">Entidad Financiera</Label>
            <Select value={currentFinancialEntity} onValueChange={handleFinancialEntityChange}>
              <SelectTrigger id="commerce-financial-entity" className="w-full">
                <SelectValue placeholder="Seleccione la entidad financiera" />
              </SelectTrigger>
              <SelectContent>
                {resolvedFinancialEntityOptions.map((option) => (
                  <SelectItem key={`finance-${option.value}`} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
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
                      <Badge variant="outline" className={getToneClasses(status.tone)}>
                        {getCommerceProcessLabel(sale.paymentStatus)}
                      </Badge>
                      <Badge variant="secondary">
                        Cuenta Contrato: {sale.client.contractAccount?.trim() || "No registrada"}
                      </Badge>
                    </div>

                    <div className="mt-4">{renderPurchaseSummary(sale)}</div>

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

            <div className="hidden sm:block">
              <div className="w-full overflow-x-auto rounded-lg border border-gray-200">
                <Table className="min-w-[2320px] table-fixed w-full border-collapse">
                  <colgroup>
                    <col className="w-[120px]" />
                    <col className="w-[160px]" />
                    <col className="w-[190px]" />
                    <col className="w-[130px]" />
                    <col className="w-[170px]" />
                    <col className="w-[170px]" />
                    <col className="w-[420px]" />
                    <col className="w-[260px]" />
                    <col className="w-[180px]" />
                    <col className="w-[200px]" />
                    <col className="w-[170px]" />
                    <col className="w-[210px]" />
                    <col className="w-[90px]" />
                    <col className="w-[240px]" />
                  </colgroup>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="sticky left-0 z-20 w-[120px] bg-background px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">ID Venta</TableHead>
                      <TableHead className="w-[160px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fecha / Hora</TableHead>
                      <TableHead className="w-[190px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cliente</TableHead>
                      <TableHead className="w-[130px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cédula</TableHead>
                      <TableHead className="w-[170px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cuenta Contrato</TableHead>
                      <TableHead className="w-[170px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Financiera</TableHead>
                      <TableHead className="w-[420px] px-4 py-3 text-left align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Resumen de Compra</TableHead>
                      <TableHead className="w-[260px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Soportes</TableHead>
                      <TableHead className="w-[180px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Valor Total</TableHead>
                      <TableHead className="w-[200px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Descuento Automático</TableHead>
                      <TableHead className="w-[170px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">IVA del Descuento</TableHead>
                      <TableHead className="w-[210px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Valor Neto a Recibir</TableHead>
                      <TableHead className="w-[90px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cuotas</TableHead>
                      <TableHead className="w-[240px] px-4 py-3 text-center align-middle text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.map((sale) => {
                      const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
                      const completedTrace = getCompletedTrace(
                        getSalePortfolioTrace(sale.evidences, Boolean(sale.client)),
                      );
                      const dateParts = formatDateParts(sale.createdAt);

                      return (
                        <TableRow key={sale.id} className="align-top">
                          <TableCell className="sticky left-0 z-10 w-[120px] whitespace-nowrap bg-background px-4 py-4 align-top font-semibold text-foreground">
                            {getSaleDisplayCode(sale)}
                          </TableCell>
                          <TableCell className="w-[160px] px-4 py-4 align-top">
                            <div className="flex flex-col items-start gap-0.5 whitespace-nowrap">
                              <span className="text-sm text-foreground">{dateParts.date}</span>
                              <span className="text-xs text-gray-500">{dateParts.time}</span>
                            </div>
                          </TableCell>
                          <TableCell className="w-[190px] px-4 py-4 align-top">
                            <div className="break-words font-medium text-foreground">{sale.client.fullName}</div>
                          </TableCell>
                          <TableCell className="w-[130px] px-4 py-4 align-top">
                            <div className="break-all font-medium text-foreground">{sale.client.cc}</div>
                          </TableCell>
                          <TableCell className="w-[170px] px-4 py-4 align-top">
                            <div className="break-all font-medium text-foreground">
                              {sale.client.contractAccount?.trim() || "No registrada"}
                            </div>
                          </TableCell>
                          <TableCell className="w-[170px] px-4 py-4 align-top">
                            <div className="break-all font-medium text-foreground">
                              {getFinancialEntityLabel(sale.financialEntity)}
                            </div>
                          </TableCell>
                          <TableCell className="w-[420px] px-4 py-4 align-top">
                            <div className="w-full max-w-[420px] overflow-hidden">
                              {renderPurchaseSummary(sale)}
                            </div>
                          </TableCell>
                          <TableCell className="w-[260px] px-4 py-4 align-top text-center">
                            <div className="mx-auto flex w-full max-w-[260px] flex-col items-center justify-center gap-1 break-words">
                              {renderSupportLinks(sale)}
                            </div>
                          </TableCell>
                          <TableCell className="w-[180px] whitespace-nowrap px-4 py-4 align-top text-center font-semibold tabular-nums">
                            {formatCurrency(sale.saleValue)}
                          </TableCell>
                          <TableCell className="w-[200px] whitespace-nowrap px-4 py-4 align-top text-center font-semibold tabular-nums">
                            {formatCurrency(sale.automaticDiscountValue)}      
                          </TableCell>
                          <TableCell className="w-[170px] whitespace-nowrap px-4 py-4 align-top text-center font-semibold tabular-nums">
                            {formatCurrency(sale.discountVatValue)}
                          </TableCell>
                          <TableCell className="w-[210px] whitespace-nowrap px-4 py-4 align-top text-center font-semibold tabular-nums text-emerald-700">       
                            {formatCurrency(sale.netReceiveValue)}
                          </TableCell>
                          <TableCell className="w-[90px] px-4 py-4 align-top text-center font-medium">{sale.installments}</TableCell>
                          <TableCell className="w-[240px] px-4 py-4 align-top text-center">
                            <div className="mx-auto flex w-full max-w-[240px] flex-wrap items-center justify-center gap-2">
                              <Badge variant="outline" className={getToneClasses(status.tone)}>
                                {getCommerceProcessLabel(sale.paymentStatus)}
                              </Badge>
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto shrink-0 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 transition-all hover:bg-slate-200 active:scale-95"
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
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-muted-foreground">
                Página {pagination.page} de {pagination.totalPages} • {pagination.totalCount} ventas registradas
              </div>
              <div className="flex items-center gap-2">
                {pagination.hasPreviousPage ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/my-sales?page=${pagination.page - 1}`}>Anterior</Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    Anterior
                  </Button>
                )}

                <div className="min-w-[120px] text-center text-sm font-medium text-foreground">
                  Página {pagination.page}
                </div>

                {pagination.hasNextPage ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/my-sales?page=${pagination.page + 1}`}>Siguiente</Link>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    Siguiente
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
