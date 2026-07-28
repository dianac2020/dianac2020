"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type ActivationHistoryRow = {
  id: string;
  commerceCode: string | null;
  businessName: string;
  nit: string;
  activatedAt: string | null;
  contractUrl: string | null;
};

const ACTIVATION_HISTORY_PAGE_SIZE = 10;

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

export function ActivationHistoryBoard({ rows }: { rows: ActivationHistoryRow[] }) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(rows.length / ACTIVATION_HISTORY_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedRows = useMemo(
    () =>
      rows.slice(
        (safePage - 1) * ACTIVATION_HISTORY_PAGE_SIZE,
        safePage * ACTIVATION_HISTORY_PAGE_SIZE,
      ),
    [rows, safePage],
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

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no hay comercios activados en este entorno local.
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Historial de Activados</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3 sm:hidden">
          {paginatedRows.map((commerce) => (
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
                  <Button asChild variant="outline" size="sm" className="shrink-0">
                    <a href={`/api/commerce-contracts/${commerce.id}`} target="_blank" rel="noreferrer">
                      <FileText className="h-4 w-4" />
                      Ver PDF
                    </a>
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
              {paginatedRows.map((commerce) => (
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
                      <Button asChild variant="outline" size="sm">
                        <a href={`/api/commerce-contracts/${commerce.id}`} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-4 w-4" />
                          Abrir contrato
                        </a>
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
          <div className="text-sm text-muted-foreground">
            Mostrando {(safePage - 1) * ACTIVATION_HISTORY_PAGE_SIZE + 1}-
            {Math.min(safePage * ACTIVATION_HISTORY_PAGE_SIZE, rows.length)} de {rows.length} activado
            {rows.length === 1 ? "" : "s"}
          </div>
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
      </CardContent>
    </Card>
  );
}
