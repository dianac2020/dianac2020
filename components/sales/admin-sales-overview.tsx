"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getSalePortfolioStatus } from "@/lib/ally-sales";

type AdminSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
  commerce: {
    businessName: string;
    nit: string;
    avantiStatus: string;
    businessLine: string;
    advisorOwner: { name: string; codigoAsesor: string | null } | null;
  };
  client: {
    fullName: string;
    cc: string;
    phone: string | null;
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

const PAYMENT_STATUS_OPTIONS = [
  "Pendiente de liquidación gasera",
  "Liquidación interna realizada",
  "Pendiente de transferencia",
  "Pago registrado / Conciliado",
  "En mora",
] as const;

function getSupervisorLabel(avantiStatus: string) {
  return avantiStatus === "APPROVED" || avantiStatus === "REJECTED" ? "Supervisor de Contrato" : "Sin supervisor";
}

function getAdvisorLabel(advisor: AdminSale["commerce"]["advisorOwner"]) {
  if (!advisor) {
    return "Sin asesor";
  }
  return advisor.codigoAsesor ? `${advisor.name} (${advisor.codigoAsesor})` : advisor.name;
}

function getInitialPaymentStatus(sale: AdminSale) {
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

function buildInvoiceCode(id: string) {
  return `FAC-${id.slice(0, 8).toUpperCase()}`;
}

function buildLineProductLabel(sale: AdminSale) {
  return `${sale.commerce.businessLine} / ${sale.product.name}`;
}

function buildProductDescription(sale: AdminSale) {
  const details = [`Producto: ${sale.product.name}`];
  if (sale.serial) {
    details.push(`Serial: ${sale.serial}`);
  }
  details.push(`Factura: ${buildInvoiceCode(sale.id)}`);
  return details.join(" | ");
}

function getSaleQuantity() {
  return 1;
}

export function AdminSalesOverview({
  sales,
  viewerRole,
}: {
  sales: AdminSale[];
  viewerRole: string;
}) {
  const [selectedCommerce, setSelectedCommerce] = useState<string>("ALL");
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>("ALL");
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>("ALL");
  const [paymentStatuses, setPaymentStatuses] = useState<Record<string, string>>({});
  const [paymentScheduleDates, setPaymentScheduleDates] = useState<Record<string, string>>({});

  useEffect(() => {
    setPaymentStatuses((current) =>
      Object.fromEntries(sales.map((sale) => [sale.id, current[sale.id] || getInitialPaymentStatus(sale)])),
    );
    setPaymentScheduleDates((current) => Object.fromEntries(sales.map((sale) => [sale.id, current[sale.id] || ""])));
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

  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesCommerce = selectedCommerce === "ALL" || sale.commerce.nit === selectedCommerce;
      const advisorName = sale.commerce.advisorOwner?.name ?? "Sin asesor";
      const matchesAdvisor = selectedAdvisor === "ALL" || advisorName === selectedAdvisor;
      const supervisorLabel = getSupervisorLabel(sale.commerce.avantiStatus);
      const matchesSupervisor = selectedSupervisor === "ALL" || supervisorLabel === selectedSupervisor;
      return matchesCommerce && matchesAdvisor && matchesSupervisor;
    });
  }, [sales, selectedAdvisor, selectedCommerce, selectedSupervisor]);

  const totalValue = filteredSales.reduce((sum, sale) => sum + sale.saleValue, 0);
  const uniqueCommerces = new Set(filteredSales.map((sale) => sale.commerce.nit)).size;
  const totalTransactions = filteredSales.length;

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            <Badge variant="secondary">{viewerRole === "ADMIN" ? "Administrador" : "Operación"}</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Ventas</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Consolide el control financiero y el registro operativo de ventas de los comercios.
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
            <Card className="min-w-[180px] border-blue-100 bg-blue-50/70 shadow-sm">
              <CardHeader className="flex h-32 flex-col justify-between p-6">
                <CardTitle className="text-sm font-medium text-blue-600">Ventas Globales</CardTitle>
                <div className="flex flex-1 items-center justify-center">
                  <div className="text-center text-3xl font-bold text-blue-900">{totalTransactions}</div>
                </div>
              </CardHeader>
            </Card>
            <Card className="min-w-[180px] border-purple-100 bg-purple-50/70 shadow-sm">
              <CardHeader className="flex h-32 flex-col justify-between p-6">
                <CardTitle className="text-sm font-medium text-purple-600">Comercios Activos</CardTitle>
                <div className="flex flex-1 items-center justify-center">
                  <div className="text-center text-3xl font-bold text-purple-900">{uniqueCommerces}</div>
                </div>
              </CardHeader>
            </Card>
            <Card className="min-w-[180px] border-emerald-100 bg-emerald-50/70 shadow-sm">
              <CardHeader className="flex h-32 flex-col justify-between p-6">
                <CardTitle className="text-sm font-medium text-emerald-600">Total Facturado</CardTitle>
                <div className="flex flex-1 items-center justify-center">
                  <div className="text-center text-2xl font-bold text-emerald-900">{formatCurrency(totalValue)}</div>
                </div>
              </CardHeader>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Control financiero</CardTitle>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="grid gap-2">
              <Label>Comercio</Label>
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
              <Label>Asesor</Label>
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
                  <SelectItem value="Supervisor de Contrato">Supervisor de Contrato</SelectItem>
                  <SelectItem value="Sin supervisor">Sin supervisor</SelectItem>
                </SelectContent>
              </Select>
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
              <Table className="min-w-[2200px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="bg-muted/30 text-center font-semibold text-foreground" colSpan={4}>
                      Datos de identificación
                    </TableHead>
                    <TableHead className="bg-muted/30 text-center font-semibold text-foreground" colSpan={6}>
                      Detalle de producto
                    </TableHead>
                    <TableHead className="bg-muted/30 text-center font-semibold text-foreground" colSpan={3}>
                      Seguimiento y control operativo
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    <TableHead className="min-w-[170px]">Fecha</TableHead>
                    <TableHead className="min-w-[240px]">Comercio</TableHead>
                    <TableHead className="min-w-[280px]">Asesor Comercial</TableHead>
                    <TableHead className="min-w-[340px]">Datos del Cliente</TableHead>
                    <TableHead className="min-w-[240px] px-4 py-3">Línea/Producto</TableHead>
                    <TableHead className="min-w-[340px] px-4 py-3">Descripción</TableHead>
                    <TableHead className="min-w-[110px] px-4 py-3 text-center">Cantidad</TableHead>
                    <TableHead className="min-w-[110px] px-4 py-3 text-center">Cuotas</TableHead>
                    <TableHead className="min-w-[150px] px-4 py-3 text-right">Valor Unitario</TableHead>
                    <TableHead className="min-w-[160px] px-4 py-3 text-right">Valor Total</TableHead>
                    <TableHead className="min-w-[240px] px-4 py-3">Estado de Pago</TableHead>
                    <TableHead className="min-w-[210px] px-4 py-3">Fecha Programada de Pago</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => {
                    const paymentStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
                    const quantity = getSaleQuantity();
                    const unitValue = quantity > 0 ? sale.saleValue / quantity : sale.saleValue;
                    return (
                      <TableRow key={sale.id} className="h-24">
                        <TableCell className="align-middle py-5 text-sm text-muted-foreground">{formatDate(sale.createdAt)}</TableCell>
                        <TableCell className="align-middle py-5">
                          <div className="font-medium text-foreground">{sale.commerce.businessName}</div>
                          <div className="text-xs text-muted-foreground">NIT {sale.commerce.nit}</div>
                        </TableCell>
                        <TableCell className="align-middle py-5">
                          <div className="font-medium text-foreground">{getAdvisorLabel(sale.commerce.advisorOwner)}</div>
                        </TableCell>
                        <TableCell className="align-middle py-5">
                          <div className="font-medium text-foreground">{sale.client.fullName}</div>
                          <div className="text-xs text-muted-foreground">Cédula: {sale.client.cc}</div>
                          <div className="text-xs text-muted-foreground">
                            Celular: {sale.client.phone?.trim() || "No registrado"}
                          </div>
                          <div className="text-xs text-muted-foreground">Cuenta Contrato Alcanos: No registrada</div>
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5 text-sm text-foreground">{buildLineProductLabel(sale)}</TableCell>
                        <TableCell className="align-middle px-4 py-5">
                          <div className="text-sm text-foreground">{buildProductDescription(sale)}</div>
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5 text-center text-sm font-medium text-foreground">
                          {quantity}
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5 text-center text-sm font-medium text-foreground">
                          {sale.installments}
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5 text-right text-sm text-slate-700">
                          {formatCurrency(unitValue)}
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5 text-right text-base font-bold text-foreground">
                          {formatCurrency(quantity * unitValue)}
                        </TableCell>
                        <TableCell className="align-middle px-4 py-5">
                          <div className="flex min-w-[220px] flex-col gap-3">
                            <Select
                              value={paymentStatus}
                              onValueChange={(value) =>
                                setPaymentStatuses((current) => ({
                                  ...current,
                                  [sale.id]: value,
                                }))
                              }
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
                        <TableCell className="align-middle px-4 py-5">
                          <div className="flex min-w-[190px] flex-col justify-center gap-3">
                            <Input
                              type="date"
                              value={paymentScheduleDates[sale.id] || ""}
                              onChange={(event) =>
                                setPaymentScheduleDates((current) => ({
                                  ...current,
                                  [sale.id]: event.target.value,
                                }))
                              }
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
