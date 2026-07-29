"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ChevronLeft, ChevronRight, Download, Eye } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { COMMERCE_STATUS_CHANGES_REQUIRED } from "@/lib/commerce-flow";

export type TrackingAuditItem = {
  id: string;
  nit: string;
  businessName: string;
  advisorLabel?: string | null;
  status: string;
  statusLabel: string;
  stageLabel: string;
  stageBadgeClassName: string;
  observation: string;
};

const TRACKING_PAGE_SIZE = 10;
const TRACKING_STAGE_OPTIONS = [
  { value: "Validación Jurídica", label: "Validación Jurídica" },
  { value: "Listo para Contrato", label: "Listo para Contrato" },
  { value: "Validación Supervisor del Contrato", label: "Validación Supervisor del Contrato" },
  { value: "Creación de Contrato MF", label: "Creación de Contrato MF" },
];

function getStatusBadgeClassName(status: string) {
  if (status === "APPROVED" || status === "ACTIVE") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }

  if (status === COMMERCE_STATUS_CHANGES_REQUIRED) {
    return "bg-sky-50 text-sky-800 border-sky-200";
  }

  if (status === "REJECTED") {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }

  return "bg-amber-50 text-amber-900 border-amber-200";
}

function normalizeFilterText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesStatusFilter(item: TrackingAuditItem, filterValue: string) {
  if (filterValue === "ALL") return true;
  if (filterValue === "PENDING") {
    return item.status !== "ACTIVE" && item.status !== "APPROVED" && item.status !== "REJECTED";
  }

  return item.status === filterValue;
}

export function TrackingAuditTable({ items }: { items: TrackingAuditItem[] }) {
  const [selectedItem, setSelectedItem] = useState<TrackingAuditItem | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const showAdvisorColumn = items.some((item) => Boolean(item.advisorLabel?.trim()));
  const queryPlaceholder = showAdvisorColumn ? "Buscar por comercio, NIT o asesor..." : "Buscar por comercio o NIT...";

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeFilterText(query);

    return items.filter((item) => {
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(item.businessName).includes(normalizedQuery) ||
        normalizeFilterText(item.nit).includes(normalizedQuery) ||
        (showAdvisorColumn && normalizeFilterText(item.advisorLabel || "").includes(normalizedQuery));
      const matchesStage = stageFilter === "ALL" || item.stageLabel === stageFilter;

      return matchesQuery && matchesStatusFilter(item, statusFilter) && matchesStage;
    });
  }, [items, query, showAdvisorColumn, stageFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, statusFilter, stageFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / TRACKING_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * TRACKING_PAGE_SIZE, safePage * TRACKING_PAGE_SIZE),
    [filteredItems, safePage],
  );

  const paginationLabel =
    filteredItems.length === 0
      ? "Mostrando 0 de 0 trámites"
      : `Mostrando ${(safePage - 1) * TRACKING_PAGE_SIZE + 1}-${Math.min(
          safePage * TRACKING_PAGE_SIZE,
          filteredItems.length,
        )} de ${filteredItems.length} trámites`;

  function handleExport(format: "xlsx" | "csv") {
    if (filteredItems.length === 0) {
      toast.error(`No hay trámites para exportar en formato ${format.toUpperCase()}`);
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      filteredItems.map((item) => ({
        Comercio: item.businessName,
        NIT: item.nit,
        ...(showAdvisorColumn ? { Asesor: item.advisorLabel?.trim() || "—" } : {}),
        Estado: item.statusLabel,
        "Etapa Actual": item.stageLabel,
        Observaciones: item.observation,
      })),
    );

    worksheet["!cols"] = [
      { wch: 34 },
      { wch: 18 },
      ...(showAdvisorColumn ? [{ wch: 28 }] : []),
      { wch: 20 },
      { wch: 28 },
      { wch: 54 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Seguimiento");
    XLSX.writeFile(workbook, `seguimiento-tramites.${format === "csv" ? "csv" : "xlsx"}`, {
      bookType: format,
    });

    toast.success(`Archivo ${format.toUpperCase()} generado correctamente`);
  }

  function handleClearFilters() {
    setQuery("");
    setStatusFilter("ALL");
    setStageFilter("ALL");
    setCurrentPage(1);
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no hay trámites en seguimiento. Cuando una radicación empiece a avanzar por cumplimiento,
        aquí podrás revisar el estado, la etapa actual y las observaciones del proceso.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={queryPlaceholder}
              className="h-10 min-w-0 flex-1"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10 w-full max-w-[220px] flex-1">
                <SelectValue placeholder="Filtrar por Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                <SelectItem value="PENDING">Pendiente</SelectItem>
                <SelectItem value="REJECTED">Rechazado</SelectItem>
                <SelectItem value="ACTIVE">Activo</SelectItem>
                <SelectItem value="APPROVED">Listo para Contrato</SelectItem>
              </SelectContent>
            </Select>
            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="h-10 w-full max-w-[260px] flex-1">
                <SelectValue placeholder="Filtrar por Etapa Actual" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas las etapas</SelectItem>
                {TRACKING_STAGE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={handleClearFilters}
              disabled={query.length === 0 && statusFilter === "ALL" && stageFilter === "ALL"}
            >
              Limpiar filtros
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" className="gap-2">
                  <Download className="h-4 w-4" />
                  Exportar Reporte
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("xlsx")}>
                  Exportar a Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("csv")}>
                  Exportar a CSV (.csv)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
            No se encontraron trámites con los filtros actuales.
          </div>
        ) : (
          <>
            <div className="space-y-3 sm:hidden">
              {paginatedItems.map((item) => (
                <Card key={item.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="grid gap-1">
                      <span className="font-semibold text-foreground">{item.businessName}</span>
                      <span className="text-sm font-mono text-muted-foreground">{item.nit}</span>
                      {showAdvisorColumn && item.advisorLabel?.trim() ? (
                        <span className="text-sm text-muted-foreground">{item.advisorLabel.trim()}</span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className={getStatusBadgeClassName(item.status)}>
                        {item.statusLabel}
                      </Badge>
                      <Badge variant="outline" className={item.stageBadgeClassName}>
                        {item.stageLabel}
                      </Badge>
                    </div>
                    <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedItem(item)}>
                      <Eye className="h-4 w-4" />
                      Ver observaciones
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Comercio</TableHead>
                    <TableHead>NIT</TableHead>
                    {showAdvisorColumn ? <TableHead>Asesor</TableHead> : null}
                    <TableHead>Estado</TableHead>
                    <TableHead>Etapa Actual</TableHead>
                    <TableHead>Observaciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedItems.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.businessName}</TableCell>
                      <TableCell className="font-mono text-sm">{item.nit}</TableCell>
                      {showAdvisorColumn ? <TableCell>{item.advisorLabel?.trim() || "—"}</TableCell> : null}
                      <TableCell>
                        <Badge variant="outline" className={getStatusBadgeClassName(item.status)}>
                          {item.statusLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={item.stageBadgeClassName}>
                          {item.stageLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedItem(item)}>
                          <Eye className="h-4 w-4" />
                          Ver observaciones
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div className="text-sm text-muted-foreground">{paginationLabel}</div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
                <div className="text-sm text-muted-foreground">
                  Página {safePage} de {totalPages}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={selectedItem !== null} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Observaciones del trámite</DialogTitle>
            <DialogDescription>
              {selectedItem ? `${selectedItem.businessName} · ${selectedItem.nit}` : "Seguimiento de radicación"}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm leading-6 text-foreground">
            {selectedItem?.observation}
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setSelectedItem(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
