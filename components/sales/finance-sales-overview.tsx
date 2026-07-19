"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { updateSaleOperationalState } from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getSalePortfolioStatus, getSaleSupportSummary } from "@/lib/ally-sales";
import { toast } from "sonner";

type FinanceSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
  paymentStatus: string;
  paymentScheduledAt: string | null;
  paymentPaidAt: string | null;
  commerce: {
    businessName: string;
    nit: string;
    avantiStatus: string;
    businessLine: string;
    redescuentoPct: number;
    advisorOwner: { name: string; codigoAsesor: string | null } | null;
  };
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

const PAYMENT_STATUS_OPTIONS = [
  "Pendiente de Radicación",
  "Liquidación Interna",
  "Pendiente de Transferencia",
  "Pagada",
  "En Mora",
  "Pendiente de liquidación gasera",
  "Liquidación interna realizada",
  "Pendiente de transferencia",
  "Pago registrado / Conciliado",
  "En mora",
] as const;

function getSupervisorLabel(avantiStatus: string) {
  return avantiStatus === "APPROVED" || avantiStatus === "REJECTED"
    ? "Supervisor de Contrato"
    : "Sin supervisor";
}

function getAdvisorLabel(advisor: FinanceSale["commerce"]["advisorOwner"]) {
  if (!advisor) {
    return "Sin asesor";
  }
  return advisor.codigoAsesor ? `${advisor.name} (${advisor.codigoAsesor})` : advisor.name;
}

function getInitialPaymentStatus(sale: FinanceSale) {
  if (sale.paymentStatus?.trim()) {
    return sale.paymentStatus;
  }
  const status = getSalePortfolioStatus(sale.evidences, Boolean(sale.client));
  return status.tone === "success" ? "Pago registrado / Conciliado" : "Pendiente de liquidación gasera";
}

function getPaymentStatusBadgeClass(status: string) {
  switch (status) {
    case "Pago registrado / Conciliado":
      return "border-green-200 bg-green-100 text-green-800";
    case "En mora":
      return "border-red-200 bg-red-100 text-red-800";
    case "Pendiente de transferencia":
    case "Liquidación interna realizada":
      return "border-amber-200 bg-amber-100 text-amber-800";
    default:
      return "border-amber-200 bg-amber-100 text-amber-800";
  }
}

function buildTransactionCode(id: string) {
  return `VTA-${id.slice(0, 8).toUpperCase()}`;
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1).replace(".0", "")}%`;
}

function formatDateInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function buildProductSummary(sale: FinanceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems.map((item) => item.businessLine).join(" | ");
  }
  if (sale.product?.name) {
    return `${sale.commerce.businessLine} / ${sale.product.name}`;
  }
  return sale.commerce.businessLine;
}

function buildProductDescription(sale: FinanceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems
      .map((item) => `${item.quantity} x ${item.description}`)
      .join(" | ");
  }
  const details = [sale.product?.name || "Producto no registrado"];
  if (sale.serial) {
    details.push(`Serial: ${sale.serial}`);
  }
  return details.join(" | ");
}

function getEvidenceHref(evidence: { id?: string } | null) {
  return evidence?.id ? `/api/sale-evidences/${evidence.id}` : null;
}

function getSaleQuantity(sale: FinanceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems.reduce((sum, item) => sum + item.quantity, 0);
  }
  return 1;
}

function getUnitValue(sale: FinanceSale) {
  const quantity = getSaleQuantity(sale);
  return quantity > 0 ? sale.saleValue / quantity : sale.saleValue;
}

function getFinancialDeductions(sale: FinanceSale) {
  const intermediation = sale.saleValue * 0.1;
  const alcanosFinancial = sale.saleValue * 0.05;
  return intermediation + alcanosFinancial;
}

function getNetTransferValue(sale: FinanceSale) {
  const redescuento = sale.saleValue * sale.commerce.redescuentoPct;
  const deductions = getFinancialDeductions(sale);
  return sale.saleValue - redescuento - deductions;
}

export function FinanceSalesOverview({
  sales,
  viewerLabel = "Gestor Financiero",
}: {
  sales: FinanceSale[];
  viewerLabel?: string;
}) {
  const [selectedCommerce, setSelectedCommerce] = useState<string>("ALL");
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>("ALL");
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [paymentStatuses, setPaymentStatuses] = useState<Record<string, string>>({});
  const [paymentScheduleDates, setPaymentScheduleDates] = useState<Record<string, string>>({});
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    setPaymentStatuses((current) =>
      Object.fromEntries(sales.map((sale) => [sale.id, current[sale.id] || getInitialPaymentStatus(sale)])),
    );
    setPaymentScheduleDates((current) =>
      Object.fromEntries(
        sales.map((sale) => [sale.id, current[sale.id] || formatDateInput(sale.paymentPaidAt || sale.paymentScheduledAt)]),
      ),
    );
  }, [sales]);

  const commerces = useMemo(() => {
    const unique = new Map<string, string>();
    sales.forEach((sale) => {
      unique.set(sale.commerce.nit, sale.commerce.businessName);
    });
    return Array.from(unique.entries())
      .map(([nit, name]) => ({ nit, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [sales]);

  const advisors = useMemo(() => {
    const unique = new Map<string, string>();
    sales.forEach((sale) => {
      const advisor = sale.commerce.advisorOwner;
      if (!advisor) return;
      const label = getAdvisorLabel(advisor);
      unique.set(advisor.name, label);
    });
    return Array.from(unique.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "es"));
  }, [sales]);

  const supervisors = useMemo(() => {
    const unique = new Set<string>();
    sales.forEach((sale) => {
      unique.add(getSupervisorLabel(sale.commerce.avantiStatus));
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "es"));
  }, [sales]);

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesCommerce = selectedCommerce === "ALL" || sale.commerce.nit === selectedCommerce;
      const advisorName = sale.commerce.advisorOwner?.name ?? "Sin asesor";
      const matchesAdvisor = selectedAdvisor === "ALL" || advisorName === selectedAdvisor;
      const supervisorLabel = getSupervisorLabel(sale.commerce.avantiStatus);
      const matchesSupervisor = selectedSupervisor === "ALL" || supervisorLabel === selectedSupervisor;
      const operationalStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
      const matchesStatus = selectedStatus === "ALL" || operationalStatus === selectedStatus;
      const saleDate = new Date(sale.createdAt);
      const matchesFrom = !dateFrom || saleDate >= new Date(`${dateFrom}T00:00:00`);
      const matchesTo = !dateTo || saleDate <= new Date(`${dateTo}T23:59:59`);
      return (
        matchesCommerce &&
        matchesAdvisor &&
        matchesSupervisor &&
        matchesStatus &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [
    sales,
    selectedAdvisor,
    selectedCommerce,
    selectedSupervisor,
    selectedStatus,
    dateFrom,
    dateTo,
    paymentStatuses,
  ]);

  const totals = useMemo(() => {
    return filteredSales.reduce(
      (acc, sale) => {
        acc.gross += sale.saleValue;
        acc.net += getNetTransferValue(sale);
        acc.transactions += 1;
        return acc;
      },
      { gross: 0, net: 0, transactions: 0 },
    );
  }, [filteredSales]);

  function persistOperationalState(saleId: string, paymentStatus: string, paymentDate: string) {
    startSaving(async () => {
      const result = await updateSaleOperationalState({
        saleId,
        paymentStatus,
        paymentDate: paymentDate || null,
      });

      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar la conciliación");
        return;
      }

      toast.success("Estado operativo actualizado");
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            <Badge variant="secondary">{viewerLabel}</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Ventas</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Consolide el control financiero y el registro operativo de ventas de los comercios.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Facturado</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-foreground">{formatCurrency(totals.gross)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Neto a Transferir</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-bold text-foreground">{formatCurrency(totals.net)}</div>
                <p className="mt-1 text-xs text-muted-foreground">{totals.transactions} transacciones visibles</p>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Control financiero</CardTitle>
          </div>

          <div className="grid gap-4 md:grid-cols-4 xl:grid-cols-6">
            <div className="grid gap-2">
              <Label>Comercio Aliado</Label>
              <Select value={selectedCommerce} onValueChange={setSelectedCommerce}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {commerces.map((commerce) => (
                    <SelectItem key={commerce.nit} value={commerce.nit}>
                      {commerce.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Asesor Comercial</Label>
              <Select value={selectedAdvisor} onValueChange={setSelectedAdvisor}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {advisors.map((advisor) => (
                    <SelectItem key={advisor.key} value={advisor.key}>
                      {advisor.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="Sin asesor">Sin asesor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Supervisor</Label>
              <Select value={selectedSupervisor} onValueChange={setSelectedSupervisor}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {supervisors.map((supervisor) => (
                    <SelectItem key={supervisor} value={supervisor}>
                      {supervisor}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Estado de Liquidación</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {PAYMENT_STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Fecha Desde</Label>
              <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
            </div>

            <div className="grid gap-2">
              <Label>Fecha Hasta</Label>
              <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredSales.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              No hay ventas para los filtros seleccionados.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[2900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[170px]">Fecha de Radicación</TableHead>
                    <TableHead className="min-w-[260px]">Comercio / Asesor</TableHead>
                    <TableHead className="min-w-[180px]">Supervisor</TableHead>
                    <TableHead className="min-w-[220px]">Nombre del Cliente</TableHead>
                    <TableHead className="min-w-[170px]">Documento</TableHead>
                    <TableHead className="min-w-[170px]">Cuenta Contrato</TableHead>
                    <TableHead className="min-w-[170px]">Código Interno Factura / Venta</TableHead>
                    <TableHead className="min-w-[240px]">Resumen de Compra</TableHead>
                    <TableHead className="min-w-[170px] text-right">Valor Total de la Venta</TableHead>
                    <TableHead className="min-w-[200px]">Soportes</TableHead>
                    <TableHead className="min-w-[190px]">% Descuento Alcanos</TableHead>
                    <TableHead className="min-w-[210px] text-right">Deducciones Aplicadas</TableHead>
                    <TableHead className="min-w-[210px] text-right">Valor Esperado</TableHead>
                    <TableHead className="min-w-[250px]">Estado de Pago</TableHead>
                    <TableHead className="min-w-[220px]">Fecha de Pago Programada / Realizada</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => {
                    const paymentStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
                    const supports = getSaleSupportSummary(sale.evidences);
                    const deductions = getFinancialDeductions(sale);
                    const netTransfer = getNetTransferValue(sale);
                    const supervisorLabel = getSupervisorLabel(sale.commerce.avantiStatus);
                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="align-middle py-4 text-sm text-muted-foreground">{formatDate(sale.createdAt)}</TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="font-medium text-foreground">{sale.commerce.businessName}</div>
                          <div className="text-xs text-muted-foreground">NIT {sale.commerce.nit}</div>
                          <div className="font-medium text-foreground">{getAdvisorLabel(sale.commerce.advisorOwner)}</div>
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <Badge variant="outline" className="font-medium">
                            {supervisorLabel}
                          </Badge>
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="font-medium text-foreground">{sale.client.fullName}</div>
                        </TableCell>
                        <TableCell className="align-middle py-4 text-sm font-medium text-foreground">
                          {sale.client.cc}
                        </TableCell>
                        <TableCell className="align-middle py-4 text-sm text-muted-foreground">
                          {sale.client.contractAccount?.trim() || "No registrada"}
                        </TableCell>
                        <TableCell className="align-middle py-4 text-sm font-medium text-foreground">
                          {buildTransactionCode(sale.id)}
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="font-medium text-foreground">{buildProductSummary(sale)}</div>
                          <div className="text-xs text-muted-foreground">{buildProductDescription(sale)}</div>
                        </TableCell>
                        <TableCell className="align-middle py-4 text-right text-base font-semibold text-foreground">
                          {formatCurrency(sale.saleValue)}
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button type="button" variant="outline" size="sm">
                                Ver soportes
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-2xl">
                              <DialogHeader>
                                <DialogTitle>Soportes de la venta</DialogTitle>
                                <DialogDescription>{buildTransactionCode(sale.id)} - {sale.client.fullName}</DialogDescription>
                              </DialogHeader>
                              <div className="grid gap-4 md:grid-cols-2">
                                <div className="rounded-xl border border-border p-4">
                                  <p className="text-sm font-medium text-foreground">Documento de identidad</p>
                                  {getEvidenceHref(supports.clientIdPhoto) ? (
                                    <a
                                      href={getEvidenceHref(supports.clientIdPhoto) || "#"}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
                                    >
                                      Abrir soporte
                                    </a>
                                  ) : (
                                    <p className="mt-2 text-sm text-muted-foreground">No cargado</p>
                                  )}
                                </div>
                                <div className="rounded-xl border border-border p-4">
                                  <p className="text-sm font-medium text-foreground">Entrega física</p>
                                  {getEvidenceHref(supports.productPhoto) ? (
                                    <>
                                      <a
                                        href={getEvidenceHref(supports.productPhoto) || "#"}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="mt-2 inline-block text-sm font-medium text-primary hover:underline"
                                      >
                                        Abrir soporte
                                      </a>
                                      <p className="mt-2 text-xs text-muted-foreground">
                                        GPS: {supports.productPhoto?.gpsLat ?? "N/D"}, {supports.productPhoto?.gpsLong ?? "N/D"}
                                      </p>
                                    </>
                                  ) : (
                                    <p className="mt-2 text-sm text-muted-foreground">No cargado</p>
                                  )}
                                </div>
                              </div>
                              <div className="rounded-xl border border-border p-4">
                                <p className="text-sm font-medium text-foreground">Detalle de compra</p>
                                <p className="mt-2 text-sm text-muted-foreground">{buildProductDescription(sale)}</p>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                        <TableCell className="align-middle py-4 text-sm font-medium text-foreground">
                          {formatPercent(sale.commerce.redescuentoPct)}
                        </TableCell>
                        <TableCell className="align-middle py-4 text-right text-sm text-slate-700">
                          {formatCurrency(deductions)}
                        </TableCell>
                        <TableCell className="align-middle py-4 text-right text-base font-bold text-foreground">
                          {formatCurrency(netTransfer)}
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="flex min-w-[220px] flex-col gap-3">
                            <Select
                              value={paymentStatus}
                              onValueChange={(value) => {
                                setPaymentStatuses((current) => ({
                                  ...current,
                                  [sale.id]: value,
                                }));
                                persistOperationalState(sale.id, value, paymentScheduleDates[sale.id] || "");
                              }}
                              disabled={isSaving}
                            >
                              <SelectTrigger
                                className={`h-9 w-[220px] rounded-full border border-transparent px-3 text-xs font-bold shadow-none ${getPaymentStatusBadgeClass(paymentStatus)}`}
                              >
                                <SelectValue placeholder="Seleccione un estado" />
                              </SelectTrigger>
                              <SelectContent>
                                {PAYMENT_STATUS_OPTIONS.map((option) => (
                                  <SelectItem key={option} value={option}>
                                    {option}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Badge
                              variant="outline"
                              className={`inline-flex w-fit rounded-full px-3 py-1 text-center text-xs font-bold ${getPaymentStatusBadgeClass(paymentStatus)}`}
                            >
                              {paymentStatus}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="flex min-w-[190px] flex-col justify-center gap-3">
                            <Input
                              type="date"
                              value={paymentScheduleDates[sale.id] || ""}
                              onChange={(event) => {
                                setPaymentStatuses((current) => ({
                                  ...current,
                                }));
                                setPaymentScheduleDates((current) => ({
                                  ...current,
                                  [sale.id]: event.target.value,
                                }));
                              }}
                              onBlur={(event) =>
                                persistOperationalState(
                                  sale.id,
                                  paymentStatuses[sale.id] || getInitialPaymentStatus(sale),
                                  event.target.value,
                                )
                              }
                              disabled={isSaving}
                              className="h-9 w-[180px] rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-none"
                            />
                            <span className="text-xs text-muted-foreground">
                              {paymentScheduleDates[sale.id]
                                ? `Programada para ${paymentScheduleDates[sale.id]}`
                                : "Sin fecha programada"}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
