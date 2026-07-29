"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, ExternalLink, Search } from "lucide-react";
import { toast } from "sonner";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type ActivationHistoryRow = {
  id: string;
  commerceCode: string | null;
  businessName: string;
  nit: string;
  activatedAt: string | null;
  contractUrl: string | null;
  legalRep: string;
  businessLine: string;
  redescuentoPct: number;
  contractSignedIp: string | null;
};

const BASE_PATH = "/financial-manager/activation-history";

function formatActivatedAt(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function ActivationHistoryBoard({
  rows,
  pagination,
  initialFilters,
}: {
  rows: ActivationHistoryRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  initialFilters: {
    query: string;
    from: string;
    to: string;
  };
}) {
  const router = useRouter();
  const [draftQuery, setDraftQuery] = useState(initialFilters.query);
  const [draftFromDate, setDraftFromDate] = useState(initialFilters.from);
  const [draftToDate, setDraftToDate] = useState(initialFilters.to);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    setDraftQuery(initialFilters.query);
    setDraftFromDate(initialFilters.from);
    setDraftToDate(initialFilters.to);
  }, [initialFilters.from, initialFilters.query, initialFilters.to]);

  const visiblePageNumbers = useMemo(() => {
    if (pagination.totalPages <= 5) {
      return Array.from({ length: pagination.totalPages }, (_, index) => index + 1);
    }

    if (pagination.page <= 3) {
      return [1, 2, 3, 4, 5];
    }

    if (pagination.page >= pagination.totalPages - 2) {
      return Array.from({ length: 5 }, (_, index) => pagination.totalPages - 4 + index);
    }

    return [
      pagination.page - 2,
      pagination.page - 1,
      pagination.page,
      pagination.page + 1,
      pagination.page + 2,
    ];
  }, [pagination.page, pagination.totalPages]);

  const paginationLabel =
    pagination.totalItems === 0
      ? "Mostrando 0 de 0 activados"
      : `Mostrando ${(pagination.page - 1) * pagination.pageSize + 1}-${Math.min(
          pagination.page * pagination.pageSize,
          pagination.totalItems,
        )} de ${pagination.totalItems} activado${pagination.totalItems === 1 ? "" : "s"}`;

  function buildHref(next: { page: number; query?: string; from?: string; to?: string }) {
    const params = new URLSearchParams();

    const nextQuery = (next.query ?? "").trim();
    const nextFrom = (next.from ?? "").trim();
    const nextTo = (next.to ?? "").trim();
    const nextPage = next.page;

    if (nextQuery) params.set("q", nextQuery);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextPage > 1) params.set("page", String(nextPage));

    const serialized = params.toString();
    return serialized ? `${BASE_PATH}?${serialized}` : BASE_PATH;
  }

  function buildAppliedHref(nextPage: number) {
    return buildHref({
      page: nextPage,
      query: initialFilters.query,
      from: initialFilters.from,
      to: initialFilters.to,
    });
  }

  function buildDraftHref(nextPage: number) {
    return buildHref({
      page: nextPage,
      query: draftQuery,
      from: draftFromDate,
      to: draftToDate,
    });
  }

  function handleApplyFilters(event?: FormEvent) {
    event?.preventDefault();
    router.push(buildDraftHref(1));
  }

  function handleClearFilters() {
    setDraftQuery("");
    setDraftFromDate("");
    setDraftToDate("");
    router.push(BASE_PATH);
  }

  function handleDownloadContract(commerce: ActivationHistoryRow) {
    if (!commerce.contractUrl) {
      toast.error("Contrato no disponible para este comercio");
      return;
    }

    setDownloadingId(commerce.id);
    window.open(`/api/commerce-contracts/${commerce.id}?download=1`, "_blank", "noreferrer");
    window.setTimeout(() => {
      setDownloadingId((current) => (current === commerce.id ? null : current));
    }, 900);
  }

  function handleExport(format: "xlsx" | "csv") {
    if (pagination.totalItems === 0) {
      toast.error("No hay comercios activados para exportar con los filtros actuales");
      return;
    }

    const params = new URLSearchParams();
    const normalizedQuery = initialFilters.query.trim();
    const normalizedFrom = initialFilters.from.trim();
    const normalizedTo = initialFilters.to.trim();

    if (normalizedQuery) params.set("q", normalizedQuery);
    if (normalizedFrom) params.set("from", normalizedFrom);
    if (normalizedTo) params.set("to", normalizedTo);
    params.set("format", format);

    const exportUrl = `/api/activation-history/export?${params.toString()}`;
    window.open(exportUrl, "_blank", "noreferrer");
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Historial de Activados</CardTitle>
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
            <DropdownMenuItem onClick={() => handleExport("csv")}>Exportar a CSV (.csv)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleApplyFilters} className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_repeat(2,190px)_auto_auto] md:items-end">
            <div className="space-y-1">
              <Label htmlFor="activation-history-search">Buscar</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="activation-history-search"
                  value={draftQuery}
                  onChange={(event) => setDraftQuery(event.target.value)}
                  placeholder="Código (COM-001), nombre o NIT"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="activation-history-from">Fecha desde</Label>
              <Input
                id="activation-history-from"
                type="date"
                value={draftFromDate}
                onChange={(event) => setDraftFromDate(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="activation-history-to">Fecha hasta</Label>
              <Input
                id="activation-history-to"
                type="date"
                value={draftToDate}
                onChange={(event) => setDraftToDate(event.target.value)}
              />
            </div>
            <Button type="submit" className="w-full md:w-auto">
              Aplicar
            </Button>
            <Button type="button" variant="outline" className="w-full md:w-auto" onClick={handleClearFilters}>
              Limpiar
            </Button>
          </div>
        </form>

        {pagination.totalItems === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
            Aún no hay comercios activados con los filtros actuales.
          </div>
        ) : (
          <>
            <div className="text-sm text-muted-foreground">{paginationLabel}</div>

            <div className="space-y-3 sm:hidden">
              {rows.map((commerce) => (
            <div key={commerce.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">
                    {commerce.commerceCode || "Pendiente de código"}
                  </div>
                  <div className="mt-1 text-sm text-foreground">{commerce.businessName}</div>
                  <div className="text-xs text-muted-foreground">{commerce.nit}</div>
                </div>
                {commerce.contractUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => handleDownloadContract(commerce)}
                    disabled={downloadingId === commerce.id}
                  >
                    <ExternalLink className="h-4 w-4" />
                    {downloadingId === commerce.id ? "Abriendo..." : "Abrir contrato"}
                  </Button>
                ) : null}
              </div>
              <div className="mt-3 text-sm text-muted-foreground">
                Activado el {formatActivatedAt(commerce.activatedAt)}
              </div>
            </div>
              ))}
            </div>

            <div className="hidden sm:block">
              <Table className="min-w-[820px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Código de Comercio</TableHead>
                    <TableHead>Nombre del Comercio</TableHead>
                    <TableHead>NIT</TableHead>
                    <TableHead>Fecha de Activación</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((commerce) => (
                    <TableRow key={commerce.id}>
                      <TableCell className="font-medium">
                        {commerce.commerceCode || "Pendiente de código"}
                      </TableCell>
                      <TableCell>{commerce.businessName}</TableCell>
                      <TableCell>{commerce.nit}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatActivatedAt(commerce.activatedAt)}
                      </TableCell>
                      <TableCell>
                        {commerce.contractUrl ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadContract(commerce)}
                            disabled={downloadingId === commerce.id}
                          >
                            <ExternalLink className="h-4 w-4" />
                            {downloadingId === commerce.id ? "Abriendo..." : "Abrir contrato"}
                          </Button>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div className="text-sm text-muted-foreground">{paginationLabel}</div>
              <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1">
                {pagination.page > 1 ? (
                  <Button type="button" variant="ghost" size="sm" className="h-9 w-9 px-0" asChild>
                    <Link href={buildAppliedHref(pagination.page - 1)}>
                      <ChevronLeft className="h-4 w-4" />
                      <span className="sr-only">Página anterior</span>
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" size="sm" className="h-9 w-9 px-0" disabled>
                    <ChevronLeft className="h-4 w-4" />
                    <span className="sr-only">Página anterior</span>
                  </Button>
                )}

                {visiblePageNumbers.map((pageNumber) => (
                  <Button
                    key={pageNumber}
                    type="button"
                    variant={pageNumber === pagination.page ? "default" : "ghost"}
                    size="sm"
                    className="h-9 min-w-9 px-3"
                    asChild
                  >
                    <Link href={buildAppliedHref(pageNumber)}>{pageNumber}</Link>
                  </Button>
                ))}

                {pagination.page < pagination.totalPages ? (
                  <Button type="button" variant="ghost" size="sm" className="h-9 w-9 px-0" asChild>
                    <Link href={buildAppliedHref(pagination.page + 1)}>
                      <ChevronRight className="h-4 w-4" />
                      <span className="sr-only">Página siguiente</span>
                    </Link>
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" size="sm" className="h-9 w-9 px-0" disabled>
                    <ChevronRight className="h-4 w-4" />
                    <span className="sr-only">Página siguiente</span>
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
