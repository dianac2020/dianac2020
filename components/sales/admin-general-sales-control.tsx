"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { updateSaleOperationalState } from "@/app/actions";
import type { AdminGeneralSalesControlData, AdminGeneralSalesRow } from "@/lib/admin-general-sales";
import { getBusinessLineBadgeClassName, getFinancialEntityLabel } from "@/lib/financial-entities";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDateTimeParts(value: string) {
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

function getBusinessLineBadgeClass(tone: AdminGeneralSalesRow["businessLine"]["tone"]) {
  switch (tone) {
    case "blue":
      return "border-blue-200 bg-blue-50 text-blue-700";
    case "green":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "amber":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "violet":
      return "border-violet-200 bg-violet-50 text-violet-700";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
}

function getStatusBadgeClass(tone: AdminGeneralSalesRow["flowStatus"]["tone"]) {
  switch (tone) {
    case "green":
      return "border-emerald-200 bg-emerald-100 text-emerald-800";
    case "amber":
      return "border-amber-200 bg-amber-100 text-amber-800";
    case "red":
      return "border-rose-200 bg-rose-100 text-rose-800";
    case "blue":
      return "border-cyan-200 bg-cyan-100 text-cyan-800";
    default:
      return "border-slate-200 bg-slate-100 text-slate-800";
  }
}

function getSupportStatusBadgeClass(status: "VALIDO" | "FALTANTE") {
  return status === "VALIDO"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-rose-200 bg-rose-50 text-rose-700";
}

function buildSalesUrl(data: AdminGeneralSalesControlData, overrides?: Partial<Record<string, string | number | null>>) {
  const params = new URLSearchParams();
  const applied = data.filters.applied;
  const nextFilters = {
    commerceId: applied.commerceId,
    businessLine: applied.businessLine,
    financialEntity: applied.financialEntity,
    status: applied.status,
    from: applied.from,
    to: applied.to,
    page: applied.page,
    ...overrides,
  };

  if (nextFilters.commerceId) params.set("commerceId", String(nextFilters.commerceId));
  if (nextFilters.businessLine && nextFilters.businessLine !== "ALL") {
    params.set("businessLine", String(nextFilters.businessLine));
  }
  if (nextFilters.financialEntity && nextFilters.financialEntity !== "ALL") {
    params.set("financialEntity", String(nextFilters.financialEntity));
  }
  if (nextFilters.status && nextFilters.status !== "ALL") {
    params.set("status", String(nextFilters.status));
  }
  if (nextFilters.from) params.set("from", String(nextFilters.from));
  if (nextFilters.to) params.set("to", String(nextFilters.to));
  if (Number(nextFilters.page) > 1) params.set("page", String(nextFilters.page));

  const query = params.toString();
  return query ? `/sales?${query}` : "/sales";
}

export function AdminGeneralSalesControl({ data }: { data: AdminGeneralSalesControlData }) {
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();
  const [selectedSale, setSelectedSale] = useState<AdminGeneralSalesRow | null>(null);
  type QuickKpiFilter = "SALES_TOTAL" | "ACTIVE_COMMERCES" | "ALERTS" | null;
  const [quickKpiFilter, setQuickKpiFilter] = useState<QuickKpiFilter>(null);
  const [draftFilters, setDraftFilters] = useState({
    commerceId: data.filters.applied.commerceId ?? "ALL",
    businessLine: data.filters.applied.businessLine,
    financialEntity: data.filters.applied.financialEntity ?? "ALL",
    status: data.filters.applied.status,
    from: data.filters.applied.from ?? "",
    to: data.filters.applied.to ?? "",
  });
  const [statusDraft, setStatusDraft] = useState<string>("");
  const [commentDraft, setCommentDraft] = useState("");

  useEffect(() => {
    setDraftFilters({
      commerceId: data.filters.applied.commerceId ?? "ALL",
      businessLine: data.filters.applied.businessLine,
      financialEntity: data.filters.applied.financialEntity ?? "ALL",
      status: data.filters.applied.status,
      from: data.filters.applied.from ?? "",
      to: data.filters.applied.to ?? "",
    });
  }, [data.filters.applied]);

  useEffect(() => {
    if (!selectedSale) {
      setStatusDraft("");
      setCommentDraft("");
      return;
    }

    setStatusDraft(selectedSale.flowStatus.label);
    setCommentDraft("");
  }, [selectedSale]);

  const activeCommerceIds = useMemo(() => {
    const ids = new Set<string>();
    for (const row of data.table.rows) {
      ids.add(row.commerce.id);
    }
    return ids;
  }, [data.table.rows]);

  const visibleTableRows = useMemo(() => {
    let rows =
      data.filters.applied.status === "ALL"
        ? data.table.rows
        : data.table.rows.filter((row) => row.flowStatus.code === data.filters.applied.status);

    if (quickKpiFilter === "ALERTS") {
      rows = rows.filter((row) => row.supportSummary.alerts > 0);
    } else if (quickKpiFilter === "ACTIVE_COMMERCES") {
      rows = rows.filter((row) => activeCommerceIds.has(row.commerce.id));
    }

    return rows;
  }, [activeCommerceIds, data.filters.applied.status, data.table.rows, quickKpiFilter]);

  function handleToggleQuickKpiFilter(target: Exclude<QuickKpiFilter, null>) {
    setQuickKpiFilter((current) => (current === target ? null : target));
  }

  const selectedStatusOptions = selectedSale?.detail.superuserActions.allowedTargetStatuses ?? [];
  const summaryLabel = useMemo(() => {
    if (visibleTableRows.length === 0) {
      return "0 resultados";
    }
    if (quickKpiFilter !== null) {
      return `Mostrando ${visibleTableRows.length} ventas por filtro rápido`;
    }
    const start = (data.table.pagination.page - 1) * data.table.pagination.pageSize + 1;
    const end = start + visibleTableRows.length - 1;
    if (data.table.pagination.totalItems === 0) {
      return "0 resultados";
    }
    return `${start}-${end} de ${data.table.pagination.totalItems} ventas`;
  }, [data.table.pagination, quickKpiFilter, visibleTableRows.length]);

  function handleApplyFilters() {
    const params = new URLSearchParams();
    if (draftFilters.commerceId !== "ALL") params.set("commerceId", draftFilters.commerceId);
    if (draftFilters.businessLine !== "ALL") params.set("businessLine", draftFilters.businessLine);
    if (draftFilters.financialEntity !== "ALL") params.set("financialEntity", draftFilters.financialEntity);
    if (draftFilters.status !== "ALL") params.set("status", draftFilters.status);
    if (draftFilters.from) params.set("from", draftFilters.from);
    if (draftFilters.to) params.set("to", draftFilters.to);
    router.push(params.toString() ? `/sales?${params.toString()}` : "/sales");
  }

  function handleClearFilters() {
    setDraftFilters({
      commerceId: "ALL",
      businessLine: "ALL",
      financialEntity: "ALL",
      status: "ALL",
      from: "",
      to: "",
    });
    setQuickKpiFilter(null);
    router.push("/sales");
  }

  function handleExport(format: "xlsx" | "csv") {
    if (data.exportRows.length === 0) {
      toast.error("No hay ventas para exportar con los filtros actuales");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(data.exportRows);
    worksheet["!cols"] = [
      { wch: 16 },
      { wch: 28 },
      { wch: 18 },
      { wch: 18 },
      { wch: 28 },
      { wch: 18 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 28 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Control Ventas");

    const suffix = format === "csv" ? "csv" : "xlsx";
    XLSX.writeFile(workbook, `control-ventas-admin-general.${suffix}`, {
      bookType: format,
    });
    toast.success(`Reporte ${format.toUpperCase()} generado correctamente`);
  }

  function handleOpenSale(sale: AdminGeneralSalesRow) {
    setSelectedSale(sale);
  }

  function handleSaveStatusChange() {
    if (!selectedSale) return;
    if (!statusDraft.trim()) {
      toast.error("Seleccione un estado para continuar");
      return;
    }
    if (!commentDraft.trim()) {
      toast.error("Debe registrar un motivo de auditoría");
      return;
    }

    startSaving(async () => {
      const result = await updateSaleOperationalState({
        saleId: selectedSale.id,
        paymentStatus: statusDraft,
        paymentScheduledDate: selectedSale.detail.contact.sale.paymentScheduledAt
          ? selectedSale.detail.contact.sale.paymentScheduledAt.slice(0, 10)
          : null,
        paymentPaidDate: selectedSale.detail.contact.sale.paymentPaidAt
          ? selectedSale.detail.contact.sale.paymentPaidAt.slice(0, 10)
          : null,
        comment: commentDraft,
        actionType: "FORCE_STATUS_CHANGE",
      });

      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar el estado");
        return;
      }

      toast.success("Estado actualizado con trazabilidad");
      setSelectedSale(null);
      router.refresh();
    });
  }

  function handleUnlockSale() {
    if (!selectedSale) return;
    if (!commentDraft.trim()) {
      toast.error("Debe registrar el motivo del desbloqueo");
      return;
    }

    startSaving(async () => {
      const result = await updateSaleOperationalState({
        saleId: selectedSale.id,
        paymentStatus: "Radicado",
        paymentScheduledDate: null,
        paymentPaidDate: null,
        comment: commentDraft,
        actionType: "UNLOCK",
      });

      if (!result.success) {
        toast.error(result.error || "No se pudo desbloquear el registro");
        return;
      }

      toast.success("Registro desbloqueado correctamente");
      setSelectedSale(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="flex flex-col gap-6 p-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="space-y-3">
            <Badge variant="secondary">Admin General</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Control de Ventas</h2>
              <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
                Monitoree en tiempo real las radicaciones de los comercios aliados, audite soportes, revise la
                trazabilidad operativa y exporte reportes generales para control.
              </p>
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="w-full sm:w-auto">Exportar Reporte</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleExport("xlsx")}>Exportar Excel</DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport("csv")}>Exportar CSV</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card
          role="button"
          tabIndex={0}
          onClick={() => handleToggleQuickKpiFilter("SALES_TOTAL")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleToggleQuickKpiFilter("SALES_TOTAL");
            }
          }}
          className={cn(
            "cursor-pointer border-blue-100 bg-blue-50/70 transition-all duration-150 hover:shadow-md hover:ring-1",
            quickKpiFilter === "SALES_TOTAL"
              ? "ring-2 ring-blue-500 ring-offset-2 shadow-md scale-[1.01]"
              : "hover:ring-blue-200"
          )}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-700">Total Ventas Radicadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-950">{data.kpis.totalSalesFiled}</div>
            <p className="mt-1 text-xs text-blue-700/80">Métricas del mes en la vista global</p>
          </CardContent>
        </Card>
        <Card
          role="button"
          tabIndex={0}
          onClick={() => handleToggleQuickKpiFilter("ACTIVE_COMMERCES")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleToggleQuickKpiFilter("ACTIVE_COMMERCES");
            }
          }}
          className={cn(
            "cursor-pointer border-emerald-100 bg-emerald-50/70 transition-all duration-150 hover:shadow-md hover:ring-1",
            quickKpiFilter === "ACTIVE_COMMERCES"
              ? "ring-2 ring-emerald-500 ring-offset-2 shadow-md scale-[1.01]"
              : "hover:ring-emerald-200"
          )}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-700">Comercios Activos con Ventas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-950">{data.kpis.activeCommercesWithSales}</div>
            <p className="mt-1 text-xs text-emerald-700/80">Aliados con actividad en el período mensual</p>
          </CardContent>
        </Card>
        <Card
          role="button"
          tabIndex={0}
          onClick={() => handleToggleQuickKpiFilter("ALERTS")}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleToggleQuickKpiFilter("ALERTS");
            }
          }}
          className={cn(
            "cursor-pointer border-amber-100 bg-amber-50/70 transition-all duration-150 hover:shadow-md hover:ring-1",
            quickKpiFilter === "ALERTS"
              ? "ring-2 ring-amber-500 ring-offset-2 shadow-md scale-[1.01]"
              : "hover:ring-amber-200"
          )}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-700">Alertas de Soportes Rechazados</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-950">{data.kpis.supportAlerts}</div>
            <p className="mt-1 text-xs text-amber-700/80">Ventas con alertas documentales o faltantes</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Filtros de control</CardTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              Acote la operación por comercio, línea, estado y fechas para revisar la trazabilidad general.
            </p>
          </div>

          <div className="flex w-full flex-nowrap items-end gap-2 overflow-hidden">
            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Comercio origen</Label>
              <Select
                value={draftFilters.commerceId}
                onValueChange={(value) => setDraftFilters((current) => ({ ...current, commerceId: value }))}
              >
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Todos los comercios" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos los comercios</SelectItem>
                  {data.filters.options.commerces.map((commerce) => (
                    <SelectItem key={commerce.id} value={commerce.id}>
                      {commerce.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Línea de negocio</Label>
              <Select
                value={draftFilters.businessLine}
                onValueChange={(value) => setDraftFilters((current) => ({ ...current, businessLine: value }))}
              >
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  {data.filters.options.businessLines.map((businessLine) => (
                    <SelectItem key={businessLine.value} value={businessLine.value}>
                      {businessLine.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Financiera</Label>
              <Select
                value={draftFilters.financialEntity}
                onValueChange={(value) => setDraftFilters((current) => ({ ...current, financialEntity: value }))}
              >
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent>
                  {data.filters.options.financialEntities.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Estado general</Label>
              <Select
                value={draftFilters.status}
                onValueChange={(value) =>
                  setDraftFilters((current) => ({
                    ...current,
                    status: value as AdminGeneralSalesControlData["filters"]["applied"]["status"],
                  }))
                }
              >
                <SelectTrigger className="h-9 w-full min-w-0 text-sm">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  {data.filters.options.statuses.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Fecha desde</Label>
              <Input
                type="date"
                className="h-9 min-w-0 text-sm"
                value={draftFilters.from}
                onChange={(event) => setDraftFilters((current) => ({ ...current, from: event.target.value }))}
              />
            </div>

            <div className="grid min-w-0 flex-1 gap-1">
              <Label>Fecha hasta</Label>
              <Input
                type="date"
                className="h-9 min-w-0 text-sm"
                value={draftFilters.to}
                onChange={(event) => setDraftFilters((current) => ({ ...current, to: event.target.value }))}
              />
            </div>

            <div className="flex shrink-0 items-end gap-2">
              <Button className="h-9 shrink-0 px-3 text-sm" onClick={handleApplyFilters}>
                Aplicar filtros
              </Button>
              <Button variant="outline" className="h-9 shrink-0 px-3 text-sm" onClick={handleClearFilters}>
                Limpiar filtros
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tabla de Monitoreo General</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative w-full overflow-x-auto rounded-lg border border-gray-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-20 min-w-[130px] bg-white px-4 shadow-[1px_0_0_0_rgba(229,231,235,1)]">
                    ID Transacción
                  </TableHead>
                  <TableHead className="min-w-[220px] px-4">Comercio</TableHead>
                  <TableHead className="min-w-[160px] px-4">Financiera</TableHead>
                  <TableHead className="min-w-[220px] px-4">Cliente</TableHead>
                  <TableHead className="min-w-[140px] px-4">Fecha Radicación</TableHead>
                  <TableHead className="min-w-[150px] px-4 text-right">Valor Total Venta</TableHead>
                  <TableHead className="min-w-[160px] px-4">Línea de Negocio</TableHead>
                  <TableHead className="min-w-[180px] px-4">Estado del Flujo</TableHead>
                  <TableHead className="min-w-[170px] px-4 text-center">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleTableRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">
                      No se encontraron ventas para los criterios seleccionados.
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleTableRows.map((sale) => {
                    const filedAt = formatDateTimeParts(sale.filedAt);

                    return (
                      <TableRow key={sale.id} className="align-top">
                        <TableCell className="sticky left-0 z-10 bg-white px-4 py-2.5 font-semibold text-foreground shadow-[1px_0_0_0_rgba(229,231,235,1)]">
                          {sale.transactionCode}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <div className="space-y-0.5">
                            <p className="font-medium text-foreground">{sale.commerce.name}</p>
                            <p className="text-xs text-muted-foreground">NIT: {sale.commerce.nit}</p>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <div className="font-medium text-foreground">
                            {getFinancialEntityLabel(sale.financialEntity)}
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <div className="space-y-0.5">
                            <p className="font-medium text-foreground">{sale.client.fullName}</p>
                            <p className="text-xs text-gray-500">CC: {sale.client.documentNumber}</p>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">{filedAt.date}</span>
                            <span className="text-xs text-gray-500">{filedAt.time}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right align-top font-semibold text-foreground">
                          {formatCurrency(sale.saleTotal)}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <Badge
                            variant="outline"
                            className={getBusinessLineBadgeClassName(sale.businessLine.label)}
                          >
                            {sale.businessLine.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 align-top">
                          <div className="space-y-1">
                            <Badge className={cn("border", getStatusBadgeClass(sale.flowStatus.tone))}>
                              {sale.flowStatus.label}
                            </Badge>
                            {sale.supportSummary.alerts > 0 ? (
                              <p className="text-[11px] leading-4 text-rose-700/90">
                                {sale.supportSummary.missing} soporte(s) pendiente(s)
                              </p>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="min-w-[170px] px-4 py-2.5 align-top">
                          <div className="flex w-full flex-row items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              className="h-8 px-3 text-xs whitespace-nowrap"
                              onClick={() => handleOpenSale(sale)}
                            >
                              Ver Ficha de Venta
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{summaryLabel}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild disabled={!data.table.pagination.hasPreviousPage}>
                {data.table.pagination.hasPreviousPage ? (
                  <Link href={buildSalesUrl(data, { page: data.table.pagination.page - 1 })}>Anterior</Link>
                ) : (
                  <span>Anterior</span>
                )}
              </Button>
              <div className="rounded-md border px-3 py-1 text-sm font-medium">
                Página {data.table.pagination.page} de {data.table.pagination.totalPages}
              </div>
              <Button variant="outline" size="sm" asChild disabled={!data.table.pagination.hasNextPage}>
                {data.table.pagination.hasNextPage ? (
                  <Link href={buildSalesUrl(data, { page: data.table.pagination.page + 1 })}>Siguiente</Link>
                ) : (
                  <span>Siguiente</span>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Sheet open={Boolean(selectedSale)} onOpenChange={(open) => !open && setSelectedSale(null)}>
        <SheetContent side="right" className="w-full max-w-3xl overflow-y-auto sm:max-w-3xl">
          {selectedSale ? (
            <>
              <SheetHeader className="border-b pb-4">
                <SheetTitle>{selectedSale.transactionCode}</SheetTitle>
                <SheetDescription>
                  Revise la ficha ejecutiva, la trazabilidad operativa y los soportes cargados para esta venta.
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-6 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge
                    variant="outline"
                    className={getBusinessLineBadgeClassName(selectedSale.businessLine.label)}
                  >
                    {selectedSale.businessLine.label}
                  </Badge>
                  <Badge className={cn("border", getStatusBadgeClass(selectedSale.flowStatus.tone))}>
                    {selectedSale.flowStatus.label}
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    Radicada el {formatDateTimeParts(selectedSale.filedAt).date} a las{" "}
                    {formatDateTimeParts(selectedSale.filedAt).time}
                  </p>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Datos de contacto</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-6 lg:grid-cols-2">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cliente</p>
                      <div className="space-y-2 text-sm">
                        <p><span className="font-medium">Nombre:</span> {selectedSale.detail.contact.client.fullName}</p>
                        <p><span className="font-medium">Documento:</span> {selectedSale.detail.contact.client.documentNumber}</p>
                        <p><span className="font-medium">Celular:</span> {selectedSale.detail.contact.client.phone || "No registra"}</p>
                        <p><span className="font-medium">Correo:</span> {selectedSale.detail.contact.client.email || "No registra"}</p>
                        <p><span className="font-medium">Dirección:</span> {selectedSale.detail.contact.client.address || "No registra"}</p>
                        <p><span className="font-medium">Ciudad:</span> {selectedSale.detail.contact.client.city || "No registra"}</p>
                        <p><span className="font-medium">Departamento:</span> {selectedSale.detail.contact.client.department || "No registra"}</p>
                        <p><span className="font-medium">Cuenta contrato:</span> {selectedSale.detail.contact.client.contractAccount || "No registra"}</p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Comercio y venta</p>
                      <div className="space-y-2 text-sm">
                        <p><span className="font-medium">Comercio:</span> {selectedSale.detail.contact.commerce.name}</p>
                        <p><span className="font-medium">NIT:</span> {selectedSale.detail.contact.commerce.nit}</p>
                        <p><span className="font-medium">Ciudad:</span> {selectedSale.detail.contact.commerce.city || "No registra"}</p>
                        <p><span className="font-medium">Departamento:</span> {selectedSale.detail.contact.commerce.department || "No registra"}</p>
                        <p><span className="font-medium">Línea:</span> {selectedSale.detail.contact.commerce.businessLine}</p>
                        <p><span className="font-medium">Asesor:</span> {selectedSale.detail.contact.commerce.advisorName || "Sin asignar"}</p>
                        <Separator className="my-3" />
                        <p><span className="font-medium">Valor bruto:</span> {formatCurrency(selectedSale.detail.contact.sale.grossValue)}</p>
                        <p><span className="font-medium">Neto informativo:</span> {formatCurrency(selectedSale.detail.contact.sale.netValueReadOnly)}</p>
                        <p><span className="font-medium">Cuotas:</span> {selectedSale.detail.contact.sale.installments}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Trazabilidad / Log de estados</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {selectedSale.detail.timeline.map((event, index) => {
                        const eventMoment = formatDateTimeParts(event.performedAt);
                        return (
                          <div key={event.id} className="flex gap-4">
                            <div className="flex flex-col items-center">
                              <div className="mt-1 size-3 rounded-full bg-primary" />
                              {index < selectedSale.detail.timeline.length - 1 ? (
                                <div className="mt-1 h-full min-h-8 w-px bg-border" />
                              ) : null}
                            </div>
                            <div className="space-y-1 pb-2">
                              <p className="font-medium text-foreground">{event.comment}</p>
                              <p className="text-xs text-muted-foreground">
                                {event.performedBy} • {event.performedByRole} • {eventMoment.date} {eventMoment.time}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Estado: {event.fromStatus ? `${event.fromStatus} → ` : ""}
                                {event.toStatus}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Visor de soportes</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-4">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Requeridos</p>
                        <p className="mt-1 text-lg font-semibold">{selectedSale.detail.supports.summary.totalRequired}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Disponibles</p>
                        <p className="mt-1 text-lg font-semibold">{selectedSale.detail.supports.summary.available}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Faltantes</p>
                        <p className="mt-1 text-lg font-semibold">{selectedSale.detail.supports.summary.missing}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Alerta</p>
                        <p className="mt-1 text-lg font-semibold">
                          {selectedSale.detail.supports.summary.hasAlert ? "Sí" : "No"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-foreground">Soportes globales</p>
                      <div className="space-y-3">
                        {selectedSale.detail.supports.global.map((document) => (
                          <div key={document.id} className="rounded-lg border p-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="space-y-1">
                                <p className="font-medium text-foreground">{document.label}</p>
                                <p className="text-xs text-muted-foreground">
                                  {document.uploadedAt
                                    ? `Cargado: ${formatDateTimeParts(document.uploadedAt).date} ${formatDateTimeParts(document.uploadedAt).time}`
                                    : "Pendiente de carga"}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge className={cn("border", getSupportStatusBadgeClass(document.status))}>
                                  {document.status}
                                </Badge>
                                {document.href ? (
                                  <Button size="sm" variant="outline" asChild>
                                    <a href={document.href} target="_blank" rel="noreferrer">
                                      Ver soporte
                                    </a>
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-foreground">Soportes por ítem</p>
                      <div className="space-y-4">
                        {selectedSale.detail.supports.items.map((item) => (
                          <div key={item.itemId} className="rounded-lg border p-4">
                            <p className="font-medium text-foreground">
                              Ítem {item.itemIndex} · {item.businessLine}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>

                            <div className="mt-3 space-y-3">
                              {item.documents.map((document) => (
                                <div key={document.id} className="rounded-md border bg-muted/20 p-3">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-1">
                                      <p className="font-medium text-foreground">{document.label}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {document.uploadedAt
                                          ? `Cargado: ${formatDateTimeParts(document.uploadedAt).date} ${formatDateTimeParts(document.uploadedAt).time}`
                                          : "Pendiente de carga"}
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge className={cn("border", getSupportStatusBadgeClass(document.status))}>
                                        {document.status}
                                      </Badge>
                                      {document.href ? (
                                        <Button size="sm" variant="outline" asChild>
                                          <a href={document.href} target="_blank" rel="noreferrer">
                                            Ver soporte
                                          </a>
                                        </Button>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {data.meta.permissions.superuserSalesControl ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Acciones de SuperUser</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label>Nuevo estado</Label>
                          <Select value={statusDraft} onValueChange={setStatusDraft}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Seleccione un estado" />
                            </SelectTrigger>
                            <SelectContent>
                              {selectedStatusOptions.map((status) => (
                                <SelectItem key={status.value} value={status.value}>
                                  {status.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="rounded-lg border bg-muted/20 p-4 text-sm text-muted-foreground">
                          El Admin General puede forzar cambios operativos y desbloquear registros, pero solo como
                          control de flujo. Los valores monetarios se mantienen en modo solo lectura.
                        </div>
                      </div>

                      <div className="grid gap-2">
                        <Label>Motivo / comentario de auditoría</Label>
                        <Textarea
                          value={commentDraft}
                          onChange={(event) => setCommentDraft(event.target.value)}
                          placeholder="Explique la razón del cambio o del desbloqueo"
                          rows={4}
                        />
                      </div>

                      <div className="flex flex-wrap gap-3">
                        <Button onClick={handleSaveStatusChange} disabled={isSaving}>
                          {isSaving ? "Guardando..." : "Forzar Cambio de Estado"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleUnlockSale}
                          disabled={isSaving || !selectedSale.detail.superuserActions.canUnlockSale}
                        >
                          {isSaving ? "Procesando..." : "Desbloquear Registro"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
