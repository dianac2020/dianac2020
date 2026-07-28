"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ChevronLeft, ChevronRight, Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { AvantiVisitDetailDialog } from "@/components/admin/avanti-visit-detail-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type SupervisorControlRow = {
  id: string;
  businessName: string;
  nit: string;
  validationStatus: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  validationStatusLabel: string;
  validationStatusClassName: string;
  supervisorResponsible: string;
  updatedAtLabel: string;
  observation: string;
  legalRep: string;
  businessLine: string;
  verifiedLocal: boolean;
  verifiedRep: boolean;
  verifiedExperience: boolean;
  notes: string | null;
};

type SupervisorControlBoardProps = {
  rows: SupervisorControlRow[];
  pendingCount: number;
  overdueCount: number;
  approvedCount: number;
  approvedThisMonthCount: number;
  rejectedCount: number;
  rejectionRate: number;
};

const PAGE_SIZE = 10;

function normalizeFilterText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function SupervisorControlBoard({
  rows,
  pendingCount,
  overdueCount,
  approvedCount,
  approvedThisMonthCount,
  rejectedCount,
  rejectionRate,
}: SupervisorControlBoardProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [supervisorFilter, setSupervisorFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const supervisorOptions = useMemo(
    () =>
      Array.from(new Set(rows.map((row) => row.supervisorResponsible)))
        .sort((a, b) => a.localeCompare(b, "es"))
        .map((label) => ({ value: label, label })),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const normalizedQuery = normalizeFilterText(query);

    return rows.filter((row) => {
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(row.businessName).includes(normalizedQuery) ||
        normalizeFilterText(row.nit).includes(normalizedQuery);

      const matchesStatus = statusFilter === "ALL" || row.validationStatus === statusFilter;
      const matchesSupervisor = supervisorFilter === "ALL" || row.supervisorResponsible === supervisorFilter;

      return matchesQuery && matchesStatus && matchesSupervisor;
    });
  }, [query, rows, statusFilter, supervisorFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, statusFilter, supervisorFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage],
  );

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    if (safePage <= 3) {
      return [1, 2, 3, 4, 5];
    }

    if (safePage >= totalPages - 2) {
      return Array.from({ length: 5 }, (_, index) => totalPages - 4 + index);
    }

    return [safePage - 2, safePage - 1, safePage, safePage + 1, safePage + 2];
  }, [safePage, totalPages]);

  const hasActiveFilters = query.trim().length > 0 || statusFilter !== "ALL" || supervisorFilter !== "ALL";

  function handleClearFilters() {
    setQuery("");
    setStatusFilter("ALL");
    setSupervisorFilter("ALL");
    setCurrentPage(1);
  }

  function handleExport() {
    if (filteredRows.length === 0) {
      toast.error("No hay registros para exportar con los filtros actuales");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      filteredRows.map((row) => ({
        Comercio: row.businessName,
        NIT: row.nit,
        "Estado de Validación": row.validationStatusLabel,
        "Supervisor Responsable": row.supervisorResponsible,
        "Última Actualización": row.updatedAtLabel,
        "Observación / Motivo": row.observation,
      })),
    );

    worksheet["!cols"] = [
      { wch: 34 },
      { wch: 18 },
      { wch: 22 },
      { wch: 24 },
      { wch: 22 },
      { wch: 42 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Supervision");

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `control-supervisor-contrato-${today}.xlsx`);
    toast.success("Archivo Excel generado correctamente");
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pendientes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-bold text-amber-600">{pendingCount}</div>
            <p className="text-xs leading-5 text-muted-foreground">
              {overdueCount} expedientes superan las 48 horas de espera.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Aprobadas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-bold text-emerald-600">{approvedCount}</div>
            <p className="text-xs leading-5 text-muted-foreground">
              {approvedThisMonthCount} validadas técnicamente en el mes en curso.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Rechazadas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-bold text-rose-600">{rejectedCount}</div>
            <p className="text-xs leading-5 text-muted-foreground">
              Representa el {rejectionRate.toFixed(0)}% del total de radicados.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de gestión y SLA de Supervisores</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex min-w-0 flex-[2_1_640px] flex-wrap items-end gap-4">
              <div className="grid min-w-[280px] flex-[2_1_300px] gap-2">
                <label htmlFor="supervisor-search" className="text-sm font-medium text-foreground">
                  Buscar expediente
                </label>
                <Input
                  id="supervisor-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar por comercio o NIT..."
                  className="min-w-0"
                />
              </div>

              <div className="grid min-w-[200px] max-w-[240px] flex-[1_1_220px] gap-2">
                <label htmlFor="supervisor-status-filter" className="text-sm font-medium text-foreground">
                  Filtrar por Estado
                </label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger id="supervisor-status-filter" className="w-full min-w-0 max-w-full">
                    <SelectValue placeholder="Todos los estados" className="block max-w-full truncate whitespace-nowrap" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos</SelectItem>
                    <SelectItem value="PENDIENTE">Pendiente</SelectItem>
                    <SelectItem value="APROBADO">Aprobado</SelectItem>
                    <SelectItem value="RECHAZADO">Rechazado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid min-w-[200px] max-w-[240px] flex-[1_1_220px] gap-2">
                <label htmlFor="supervisor-filter" className="text-sm font-medium text-foreground">
                  Filtrar por Supervisor
                </label>
                <Select value={supervisorFilter} onValueChange={setSupervisorFilter}>
                  <SelectTrigger id="supervisor-filter" className="w-full min-w-0 max-w-full">
                    <SelectValue placeholder="Todos los supervisores" className="block max-w-full truncate whitespace-nowrap" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Todos</SelectItem>
                    {supervisorOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
              >
                <RotateCcw className="h-4 w-4" />
                Limpiar Filtros
              </Button>
              <Button type="button" variant="outline" className="gap-2" onClick={handleExport}>
                <Download className="h-4 w-4" />
                Exportar a Excel
              </Button>
            </div>
          </div>

          {filteredRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background p-6 text-sm text-muted-foreground">
              No hay expedientes que coincidan con los filtros seleccionados.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Mostrando {(safePage - 1) * PAGE_SIZE + 1} - {Math.min(safePage * PAGE_SIZE, filteredRows.length)} de {filteredRows.length} expedientes en la vista actual
                </span>
              </div>

              <div className="space-y-3 sm:hidden">
                {paginatedRows.map((row) => (
                  <div key={row.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">{row.businessName}</div>
                        <div className="mt-1 text-sm text-muted-foreground">{row.nit}</div>
                      </div>
                      <Badge variant="outline" className={row.validationStatusClassName}>
                        {row.validationStatusLabel}
                      </Badge>
                    </div>

                    <div className="mt-3 grid gap-2 text-sm">
                      <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                        <span className="text-muted-foreground">Supervisor</span>
                        <span className="text-right font-medium text-foreground">{row.supervisorResponsible}</span>
                      </div>
                      <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                        <span className="text-muted-foreground">Última actualización</span>
                        <span className="text-right font-medium text-foreground">{row.updatedAtLabel}</span>
                      </div>
                      <div className="rounded-lg bg-muted/30 px-3 py-2">
                        <span className="text-muted-foreground">Observación / Motivo</span>
                        <p className="mt-1 text-foreground">{row.observation}</p>
                      </div>
                    </div>

                    <div className="mt-3">
                      <AvantiVisitDetailDialog
                        businessName={row.businessName}
                        nit={row.nit}
                        avantiStatus={row.validationStatus}
                        legalRep={row.legalRep}
                        businessLine={row.businessLine}
                        updatedAtLabel={row.updatedAtLabel}
                        verifiedLocal={row.verifiedLocal}
                        verifiedRep={row.verifiedRep}
                        verifiedExperience={row.verifiedExperience}
                        notes={row.notes ?? row.observation}
                        triggerLabel="Ver Detalle"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[1180px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Comercio</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Estado de Validación</TableHead>
                      <TableHead>Supervisor Responsable</TableHead>
                      <TableHead>Última Actualización</TableHead>
                      <TableHead>Observación / Motivo</TableHead>
                      <TableHead className="text-center">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-medium">{row.businessName}</TableCell>
                        <TableCell>{row.nit}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={row.validationStatusClassName}>
                            {row.validationStatusLabel}
                          </Badge>
                        </TableCell>
                        <TableCell>{row.supervisorResponsible}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {row.updatedAtLabel}
                        </TableCell>
                        <TableCell className="max-w-[320px] text-sm text-muted-foreground">
                          <span className="block truncate">{row.observation}</span>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-center">
                            <AvantiVisitDetailDialog
                              businessName={row.businessName}
                              nit={row.nit}
                              avantiStatus={row.validationStatus}
                              legalRep={row.legalRep}
                              businessLine={row.businessLine}
                              updatedAtLabel={row.updatedAtLabel}
                              verifiedLocal={row.verifiedLocal}
                              verifiedRep={row.verifiedRep}
                              verifiedExperience={row.verifiedExperience}
                              notes={row.notes ?? row.observation}
                            triggerLabel="Ver Detalle"
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end">
                <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 px-0"
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    disabled={safePage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="sr-only">Página anterior</span>
                  </Button>

                  {visiblePageNumbers.map((pageNumber) => (
                    <Button
                      key={pageNumber}
                      type="button"
                      variant={pageNumber === safePage ? "default" : "ghost"}
                      size="sm"
                      className="h-9 min-w-9 px-3"
                      onClick={() => setCurrentPage(pageNumber)}
                    >
                      {pageNumber}
                    </Button>
                  ))}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 px-0"
                    onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                    disabled={safePage === totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                    <span className="sr-only">Página siguiente</span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
