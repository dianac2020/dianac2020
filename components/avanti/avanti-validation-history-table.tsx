"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type AvantiValidationHistoryItem = {
  id: string;
  businessName: string;
  nit: string;
  finalStatus: "APPROVED" | "REJECTED";
  finalStatusLabel: string;
  managedAtLabel: string;
  managedAtDateKey: string;
  notes: string;
};

const HISTORY_PAGE_SIZE = 10;

function normalizeFilterText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function AvantiValidationHistoryTable({ items }: { items: AvantiValidationHistoryItem[] }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "APPROVED" | "REJECTED">("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const filteredItems = useMemo(() => {
    const normalizedQuery = normalizeFilterText(query);

    return items.filter((item) => {
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(item.businessName).includes(normalizedQuery) ||
        normalizeFilterText(item.nit).includes(normalizedQuery);

      const matchesStatus = statusFilter === "ALL" || item.finalStatus === statusFilter;
      const matchesFromDate = !fromDate || item.managedAtDateKey >= fromDate;
      const matchesToDate = !toDate || item.managedAtDateKey <= toDate;

      return matchesQuery && matchesStatus && matchesFromDate && matchesToDate;
    });
  }, [fromDate, items, query, statusFilter, toDate]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, statusFilter, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / HISTORY_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * HISTORY_PAGE_SIZE, safePage * HISTORY_PAGE_SIZE),
    [filteredItems, safePage],
  );

  const paginationLabel =
    filteredItems.length === 0
      ? "Mostrando 0 de 0 validaciones"
      : `Mostrando ${(safePage - 1) * HISTORY_PAGE_SIZE + 1}-${Math.min(
          safePage * HISTORY_PAGE_SIZE,
          filteredItems.length,
        )} de ${filteredItems.length} validaciones`;

  function handleExport(format: "xlsx" | "csv") {
    if (filteredItems.length === 0) {
      toast.error(`No hay validaciones para exportar en formato ${format.toUpperCase()}`);
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      filteredItems.map((item) => ({
        Comercio: item.businessName,
        NIT: item.nit,
        "Estado Final": item.finalStatusLabel,
        "Fecha de Gestión": item.managedAtLabel,
        Observaciones: item.notes,
      })),
    );

    worksheet["!cols"] = [
      { wch: 34 },
      { wch: 18 },
      { wch: 20 },
      { wch: 22 },
      { wch: 54 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Historial");
    XLSX.writeFile(workbook, `historial-validaciones.${format === "csv" ? "csv" : "xlsx"}`, { bookType: format });
    toast.success(`Archivo ${format.toUpperCase()} generado correctamente`);
  }

  function handleClearFilters() {
    setQuery("");
    setStatusFilter("ALL");
    setFromDate("");
    setToDate("");
    setCurrentPage(1);
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no hay validaciones registradas en este entorno.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por comercio o NIT..."
            className="h-10 min-w-0 flex-1"
          />
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
            <SelectTrigger className="h-10 w-full max-w-[220px] flex-1">
              <SelectValue placeholder="Filtrar por Estado Final" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos los estados</SelectItem>
              <SelectItem value="APPROVED">Listo para Contrato</SelectItem>
              <SelectItem value="REJECTED">Rechazado</SelectItem>
            </SelectContent>
          </Select>
          <div className="grid gap-1">
            <Label htmlFor="avanti-history-from" className="text-xs text-muted-foreground">
              Fecha desde
            </Label>
            <Input
              id="avanti-history-from"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              max={toDate || undefined}
              className="h-10 w-[170px]"
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="avanti-history-to" className="text-xs text-muted-foreground">
              Fecha hasta
            </Label>
            <Input
              id="avanti-history-to"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              min={fromDate || undefined}
              className="h-10 w-[170px]"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={handleClearFilters}
            disabled={query.length === 0 && statusFilter === "ALL" && fromDate.length === 0 && toDate.length === 0}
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
          No se encontraron validaciones con los filtros actuales.
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Comercio / NIT</TableHead>
                <TableHead>Estado Final</TableHead>
                <TableHead>Fecha de Gestión</TableHead>
                <TableHead>Observaciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedItems.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <div className="font-semibold text-sm text-foreground">{item.businessName}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{item.nit}</div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        item.finalStatus === "APPROVED"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-rose-200 bg-rose-50 text-rose-700"
                      }
                    >
                      {item.finalStatusLabel}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.managedAtLabel}</TableCell>
                  <TableCell>
                    <span className="block max-w-[520px] truncate text-sm text-muted-foreground" title={item.notes}>
                      {item.notes}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/10 px-4 py-3">
            <div className="text-sm text-muted-foreground">{paginationLabel}</div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={safePage <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="text-sm font-medium text-foreground">
                Página {safePage} de {totalPages}
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={safePage >= totalPages}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

