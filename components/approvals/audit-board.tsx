"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import { ChevronLeft, ChevronRight, Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ApprovalActions } from "@/components/approvals/approval-actions";
import { RejectionReasonDialog } from "@/components/dashboard/rejection-reason-dialog";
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
import type { AdvisorFilterOption } from "@/lib/advisors";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { getFinancialEntityLabel } from "@/lib/financial-entities";

export type AuditBoardRow = {
  id: string;
  advisorOwnerId: string | null;
  nit: string;
  legalRep: string;
  legalRepEmail: string | null;
  businessLine: string;
  financialEntity: string;
  redescuentoPct: number;
  rejectionReason: string | null;
  advisorCorrectionNote: string | null;
  onboardingStep: string;
  attachments: Array<{ type: string; accessUrl: string }>;
  attachmentCount: number;
  auditBusinessName: string;
  auditStageLabel: string;
  auditStageBadgeClassName: string;
  auditWaitingDaysLabel: string;
  auditAdvisorResponsible: string;
  resent: boolean;
  updatedAtKey: string | null;
};

export type AuditHistoryRow = {
  id: string;
  businessName: string;
  nit: string;
  decision: string;
  decisionLabel: string;
  rejectionReason: string | null;
  managedAt: string | null;
  financialEntity: string;
  auditAdvisorResponsible: string;
};

type AuditTabKey = "process" | "history";
type AuditHistoryDecisionFilter = "ALL" | "APPROVED" | "REJECTED";

type AuditBoardProps = {
  rows: AuditBoardRow[];
  historyRows: AuditHistoryRow[];
  advisorOptions: AdvisorFilterOption[];
  role: string;
  initialTab?: AuditTabKey;
  initialHistoryDecision?: AuditHistoryDecisionFilter;
};

const AUDIT_PAGE_SIZE = 10;

function normalizeFilterText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getVisiblePageNumbers(currentPage: number, totalPages: number) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, 5];
  }

  if (currentPage >= totalPages - 2) {
    return Array.from({ length: 5 }, (_, index) => totalPages - 4 + index);
  }

  return [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
}

function getHistoryDecisionBadgeClassName(decision: string) {
  if (decision === "APPROVED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (decision === "REJECTED") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

function formatManagedAtLabel(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  }).format(date);
}

function getManagedAtDateKey(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) return null;

  return `${year}-${month}-${day}`;
}

function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  const visiblePageNumbers = useMemo(
    () => getVisiblePageNumbers(currentPage, totalPages),
    [currentPage, totalPages],
  );

  return (
    <div className="flex justify-end">
      <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 px-0"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only">Página anterior</span>
        </Button>

        {visiblePageNumbers.map((pageNumber) => (
          <Button
            key={pageNumber}
            type="button"
            variant={pageNumber === currentPage ? "default" : "ghost"}
            size="sm"
            className="h-9 min-w-9 px-3"
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </Button>
        ))}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 px-0"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
        >
          <ChevronRight className="h-4 w-4" />
          <span className="sr-only">Página siguiente</span>
        </Button>
      </div>
    </div>
  );
}

export function AuditBoard({
  rows,
  historyRows,
  advisorOptions,
  role,
  initialTab = "process",
  initialHistoryDecision = "ALL",
}: AuditBoardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<AuditTabKey>(initialTab);

  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [advisorFilter, setAdvisorFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [processDateFrom, setProcessDateFrom] = useState("");
  const [processDateTo, setProcessDateTo] = useState("");
  const [processFinancialEntity, setProcessFinancialEntity] = useState("ALL");

  const [historyQuery, setHistoryQuery] = useState("");
  const [historyDecisionFilter, setHistoryDecisionFilter] =
    useState<AuditHistoryDecisionFilter>(initialHistoryDecision);
  const [historyDateFrom, setHistoryDateFrom] = useState("");
  const [historyDateTo, setHistoryDateTo] = useState("");
  const [historyCurrentPage, setHistoryCurrentPage] = useState(1);
  const [historyFinancialEntity, setHistoryFinancialEntity] = useState("ALL");
  const [historyAdvisorFilter, setHistoryAdvisorFilter] = useState("ALL");

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setHistoryDecisionFilter(initialHistoryDecision);
  }, [initialHistoryDecision]);

  function updateUrl(tab: AuditTabKey, decision: AuditHistoryDecisionFilter) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("tab", tab);

    if (tab === "history" && decision !== "ALL") {
      params.set("decision", decision);
    } else {
      params.delete("decision");
    }

    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleTabChange(nextTab: AuditTabKey) {
    setActiveTab(nextTab);
    updateUrl(nextTab, historyDecisionFilter);
  }

  function handleHistoryDecisionChange(nextDecision: AuditHistoryDecisionFilter) {
    setHistoryDecisionFilter(nextDecision);
    setHistoryCurrentPage(1);
    updateUrl("history", nextDecision);
  }

  const stageOptions = useMemo(
    () =>
      Array.from(new Set(rows.map((row) => row.auditStageLabel)))
        .sort((a, b) => a.localeCompare(b, "es"))
        .map((label) => ({ value: label, label })),
    [rows],
  );

  const processFinancialEntityOptions = useMemo(() => {
    const entities = Array.from(new Set(rows.map((row) => row.financialEntity))).sort((a, b) =>
      a.localeCompare(b, "es"),
    );
    return entities.map((entity) => ({ value: entity, label: getFinancialEntityLabel(entity) }));
  }, [rows]);

  const historyFinancialEntityOptions = useMemo(() => {
    const entities = Array.from(new Set(historyRows.map((row) => row.financialEntity))).sort((a, b) =>
      a.localeCompare(b, "es"),
    );
    return entities.map((entity) => ({ value: entity, label: getFinancialEntityLabel(entity) }));
  }, [historyRows]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = normalizeFilterText(query);

    return rows.filter((row) => {
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(row.auditBusinessName).includes(normalizedQuery) ||
        normalizeFilterText(row.nit).includes(normalizedQuery);

      const matchesStage = stageFilter === "ALL" || row.auditStageLabel === stageFilter;
      const matchesAdvisor = advisorFilter === "ALL" || row.auditAdvisorResponsible === advisorFilter;
      const matchesFinancialEntity =
        processFinancialEntity === "ALL" || row.financialEntity === processFinancialEntity;

      const updatedAtDateKey = getManagedAtDateKey(row.updatedAtKey);
      const matchesFromDate =
        !processDateFrom || (updatedAtDateKey !== null && updatedAtDateKey >= processDateFrom);
      const matchesToDate =
        !processDateTo || (updatedAtDateKey !== null && updatedAtDateKey <= processDateTo);

      return (
        matchesQuery &&
        matchesStage &&
        matchesAdvisor &&
        matchesFinancialEntity &&
        matchesFromDate &&
        matchesToDate
      );
    });
  }, [
    advisorFilter,
    processDateFrom,
    processDateTo,
    processFinancialEntity,
    query,
    rows,
    stageFilter,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, stageFilter, advisorFilter, processDateFrom, processDateTo, processFinancialEntity]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / AUDIT_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * AUDIT_PAGE_SIZE, safePage * AUDIT_PAGE_SIZE),
    [filteredRows, safePage],
  );

  const hasActiveProcessFilters =
    query.trim().length > 0 ||
    stageFilter !== "ALL" ||
    advisorFilter !== "ALL" ||
    processFinancialEntity !== "ALL" ||
    processDateFrom.length > 0 ||
    processDateTo.length > 0;

  function handleClearProcessFilters() {
    setQuery("");
    setStageFilter("ALL");
    setAdvisorFilter("ALL");
    setProcessFinancialEntity("ALL");
    setProcessDateFrom("");
    setProcessDateTo("");
    setCurrentPage(1);
  }

  function handleProcessExport() {
    if (filteredRows.length === 0) {
      toast.error("No hay expedientes para exportar con los filtros actuales");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      filteredRows.map((row) => ({
        Comercio: row.auditBusinessName,
        NIT: row.nit,
        Financiera: getFinancialEntityLabel(row.financialEntity),
        "Etapa Actual": row.auditStageLabel,
        "Días en Espera": row.auditWaitingDaysLabel,
        "Asesor Responsable": row.auditAdvisorResponsible,
        "Número de Documentos": row.attachmentCount,
        "Porcentaje de Redescuento": formatRedescuentoPercent(row.redescuentoPct),
      })),
    );

    worksheet["!cols"] = [
      { wch: 34 },
      { wch: 18 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 24 },
      { wch: 22 },
      { wch: 24 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "AuditoriaProceso");

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `auditoria-expedientes-proceso-${today}.xlsx`);
    toast.success("Archivo Excel generado correctamente");
  }

  const filteredHistoryRows = useMemo(() => {
    const normalizedQuery = normalizeFilterText(historyQuery);

    return historyRows.filter((row) => {
      const managedAtDateKey = getManagedAtDateKey(row.managedAt);
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(row.businessName).includes(normalizedQuery) ||
        normalizeFilterText(row.nit).includes(normalizedQuery);
      const matchesDecision =
        historyDecisionFilter === "ALL" || row.decision === historyDecisionFilter;
      const matchesFromDate =
        !historyDateFrom || (managedAtDateKey !== null && managedAtDateKey >= historyDateFrom);
      const matchesToDate =
        !historyDateTo || (managedAtDateKey !== null && managedAtDateKey <= historyDateTo);
      const matchesFinancialEntity =
        historyFinancialEntity === "ALL" || row.financialEntity === historyFinancialEntity;
      const matchesAdvisor =
        historyAdvisorFilter === "ALL" || row.auditAdvisorResponsible === historyAdvisorFilter;

      return (
        matchesQuery &&
        matchesDecision &&
        matchesFromDate &&
        matchesToDate &&
        matchesFinancialEntity &&
        matchesAdvisor
      );
    });
  }, [
    historyAdvisorFilter,
    historyDateFrom,
    historyDateTo,
    historyDecisionFilter,
    historyFinancialEntity,
    historyQuery,
    historyRows,
  ]);

  useEffect(() => {
    setHistoryCurrentPage(1);
  }, [
    historyAdvisorFilter,
    historyDateFrom,
    historyDateTo,
    historyFinancialEntity,
    historyQuery,
    historyDecisionFilter,
  ]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredHistoryRows.length / AUDIT_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyCurrentPage, totalHistoryPages);

  useEffect(() => {
    if (historyCurrentPage !== safeHistoryPage) {
      setHistoryCurrentPage(safeHistoryPage);
    }
  }, [historyCurrentPage, safeHistoryPage]);

  const paginatedHistoryRows = useMemo(
    () =>
      filteredHistoryRows.slice(
        (safeHistoryPage - 1) * AUDIT_PAGE_SIZE,
        safeHistoryPage * AUDIT_PAGE_SIZE,
      ),
    [filteredHistoryRows, safeHistoryPage],
  );

  const hasActiveHistoryFilters =
    historyQuery.trim().length > 0 ||
    historyDecisionFilter !== "ALL" ||
    historyDateFrom.length > 0 ||
    historyDateTo.length > 0 ||
    historyFinancialEntity !== "ALL" ||
    historyAdvisorFilter !== "ALL";

  function handleClearHistoryFilters() {
    setHistoryQuery("");
    setHistoryDateFrom("");
    setHistoryDateTo("");
    setHistoryFinancialEntity("ALL");
    setHistoryAdvisorFilter("ALL");
    handleHistoryDecisionChange("ALL");
    setHistoryCurrentPage(1);
  }

  function handleHistoryExport() {
    if (filteredHistoryRows.length === 0) {
      toast.error("No hay expedientes históricos para exportar con los filtros actuales");
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      filteredHistoryRows.map((row) => ({
        Comercio: row.businessName,
        NIT: row.nit,
        Financiera: getFinancialEntityLabel(row.financialEntity),
        "Asesor Responsable": row.auditAdvisorResponsible,
        Estado: row.decisionLabel,
        "Motivo de rechazo": row.decision === "REJECTED" ? row.rejectionReason ?? "—" : "—",
        Gestionado: formatManagedAtLabel(row.managedAt),
      })),
    );

    worksheet["!cols"] = [
      { wch: 34 },
      { wch: 18 },
      { wch: 18 },
      { wch: 24 },
      { wch: 16 },
      { wch: 42 },
      { wch: 18 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "AuditoriaHistorico");

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `auditoria-historico-${today}.xlsx`);
    toast.success("Archivo Excel generado correctamente");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={activeTab === "process" ? "default" : "outline"}
          className="h-10"
          onClick={() => handleTabChange("process")}
        >
          Expedientes en Proceso
        </Button>
        <Button
          type="button"
          variant={activeTab === "history" ? "default" : "outline"}
          className="h-10"
          onClick={() => handleTabChange("history")}
        >
          Histórico de Gestionados
        </Button>
      </div>

      {activeTab === "process" ? (
        <Card>
          <CardHeader>
            <CardTitle>Expedientes en Proceso de Validación</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="overflow-hidden rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex flex-row flex-wrap items-end justify-between w-full gap-3">
                <div className="flex flex-row flex-wrap items-end gap-4">
                  <div className="grid min-w-[260px] max-w-[300px] shrink-0 gap-1.5">
                    <label htmlFor="audit-search" className="text-xs font-medium text-foreground">
                      Buscar expediente
                    </label>
                    <Input
                      id="audit-search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Buscar por comercio o NIT..."
                      className="min-w-0 h-10"
                    />
                  </div>

                  <div className="grid min-w-[200px] max-w-[240px] shrink-0 gap-1.5">
                    <label
                      htmlFor="audit-process-financial-entity"
                      className="text-xs font-medium text-foreground"
                    >
                      Entidad Financiera
                    </label>
                    <Select
                      value={processFinancialEntity}
                      onValueChange={setProcessFinancialEntity}
                    >
                      <SelectTrigger
                        id="audit-process-financial-entity"
                        className="h-10 w-full min-w-0 max-w-full"
                      >
                        <SelectValue placeholder="Todas las financieras" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todas las financieras</SelectItem>
                        {processFinancialEntityOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid w-40 max-w-40 shrink-0 gap-1.5">
                    <label htmlFor="audit-process-date-from" className="text-xs font-medium text-foreground">
                      Fecha desde
                    </label>
                    <Input
                      id="audit-process-date-from"
                      type="date"
                      value={processDateFrom}
                      onChange={(event) => setProcessDateFrom(event.target.value)}
                      className="h-10 w-40 min-w-0"
                      max={processDateTo || undefined}
                    />
                  </div>

                  <div className="grid w-40 max-w-40 shrink-0 gap-1.5">
                    <label htmlFor="audit-process-date-to" className="text-xs font-medium text-foreground">
                      Fecha hasta
                    </label>
                    <Input
                      id="audit-process-date-to"
                      type="date"
                      value={processDateTo}
                      onChange={(event) => setProcessDateTo(event.target.value)}
                      className="h-10 w-40 min-w-0"
                      min={processDateFrom || undefined}
                    />
                  </div>

                  <div className="grid min-w-[200px] max-w-[240px] shrink-0 gap-1.5">
                    <label htmlFor="audit-stage-filter" className="text-xs font-medium text-foreground">
                      Filtrar por Etapa
                    </label>
                    <Select value={stageFilter} onValueChange={setStageFilter}>
                      <SelectTrigger id="audit-stage-filter" className="h-10 w-full min-w-0 max-w-full">
                        <SelectValue placeholder="Todas las etapas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todas las etapas</SelectItem>
                        {stageOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid min-w-[200px] max-w-[240px] shrink-0 gap-1.5">
                    <label htmlFor="audit-advisor-filter" className="text-xs font-medium text-foreground">
                      Filtrar por Asesor
                    </label>
                    <Select value={advisorFilter} onValueChange={setAdvisorFilter}>
                      <SelectTrigger id="audit-advisor-filter" className="h-10 w-full min-w-0 max-w-full">
                        <SelectValue placeholder="Todos los asesores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todos los asesores</SelectItem>
                        {advisorOptions.map((option) => (
                          <SelectItem key={option.id} value={option.label}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="ml-auto flex flex-row items-center gap-2 self-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 gap-2 whitespace-nowrap"
                    onClick={handleClearProcessFilters}
                    disabled={!hasActiveProcessFilters}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Limpiar Filtros
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 gap-2 whitespace-nowrap"
                    onClick={handleProcessExport}
                  >
                    <Download className="h-4 w-4" />
                    Exportar a Excel
                  </Button>
                </div>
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
                    Mostrando {(safePage - 1) * AUDIT_PAGE_SIZE + 1} -{" "}
                    {Math.min(safePage * AUDIT_PAGE_SIZE, filteredRows.length)} de {filteredRows.length} expediente
                    {filteredRows.length === 1 ? "" : "s"} en la vista actual
                  </span>
                </div>

                <div className="space-y-3 sm:hidden">
                  {paginatedRows.map((row) => (
                    <div key={row.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="truncate font-semibold text-foreground">{row.auditBusinessName}</div>
                            {row.resent ? (
                              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                                Reenvío
                              </Badge>
                            ) : null}
                          </div>
                          <div className="mt-1 truncate font-mono text-sm text-muted-foreground">{row.nit}</div>
                        </div>
                        <Badge variant="outline" className="shrink-0 text-muted-foreground">
                          {row.auditWaitingDaysLabel}
                        </Badge>
                      </div>

                      <div className="mt-3 grid gap-2 text-sm">
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Etapa actual</span>
                          <Badge className={row.auditStageBadgeClassName}>{row.auditStageLabel}</Badge>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Asesor responsable</span>
                          <span className="text-right font-medium text-foreground">{row.auditAdvisorResponsible}</span>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Redescuento</span>
                          <span className="font-medium text-foreground">
                            {formatRedescuentoPercent(Number(row.redescuentoPct))}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Documentos</span>
                          <span className="font-medium text-foreground">{row.attachmentCount}</span>
                        </div>
                      </div>

                      <div className="mt-3">
                        {role === "OFICIAL_CUMPLIMIENTO" && row.onboardingStep === "LEGAL_VALIDATION" ? (
                          <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">
                            Oficial de Cumplimiento
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            Vista de auditoría administrativa
                          </Badge>
                        )}
                      </div>

                      <div className="mt-3">
                        <ApprovalActions
                          commerceId={row.id}
                          advisorOwnerId={row.advisorOwnerId}
                          advisorOptions={advisorOptions}
                          businessName={row.auditBusinessName}
                          nit={row.nit}
                          legalRep={row.legalRep}
                          legalRepEmail={row.legalRepEmail}
                          businessLine={row.businessLine}
                          financialEntity={row.financialEntity}
                          redescuentoLabel={formatRedescuentoPercent(Number(row.redescuentoPct))}
                          attachments={row.attachments}
                          rejectionReason={row.rejectionReason}
                          advisorCorrectionNote={row.advisorCorrectionNote}
                          onboardingStep={row.onboardingStep}
                          role={role}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden w-full overflow-x-auto sm:block">
                  <Table className="min-w-[920px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Comercio</TableHead>
                        <TableHead>NIT</TableHead>
                        <TableHead>Financiera</TableHead>
                        <TableHead>Etapa Actual</TableHead>
                        <TableHead>Días en Espera</TableHead>
                        <TableHead>Asesor Responsable</TableHead>
                        <TableHead className="text-center">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedRows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{row.auditBusinessName}</span>
                              {row.resent ? (
                                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                                  Reenvío
                                </Badge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm">{row.nit}</TableCell>
                          <TableCell>{getFinancialEntityLabel(row.financialEntity)}</TableCell>
                          <TableCell>
                            <Badge className={row.auditStageBadgeClassName}>{row.auditStageLabel}</Badge>
                          </TableCell>
                          <TableCell>{row.auditWaitingDaysLabel}</TableCell>
                          <TableCell>{row.auditAdvisorResponsible}</TableCell>
                          <TableCell>
                            <div className="flex justify-center">
                              <ApprovalActions
                                commerceId={row.id}
                                advisorOwnerId={row.advisorOwnerId}
                                advisorOptions={advisorOptions}
                                businessName={row.auditBusinessName}
                                nit={row.nit}
                                legalRep={row.legalRep}
                                legalRepEmail={row.legalRepEmail}
                                businessLine={row.businessLine}
                                financialEntity={row.financialEntity}
                                redescuentoLabel={formatRedescuentoPercent(Number(row.redescuentoPct))}
                                attachments={row.attachments}
                                rejectionReason={row.rejectionReason}
                                advisorCorrectionNote={row.advisorCorrectionNote}
                                onboardingStep={row.onboardingStep}
                                role={role}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle>Histórico de Gestionados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="overflow-hidden rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex flex-row flex-wrap items-end justify-between w-full gap-3">
                <div className="flex flex-row flex-wrap items-end gap-4">
                  <div className="grid w-[260px] max-w-[260px] shrink-0 gap-1.5">
                    <label htmlFor="audit-history-search" className="text-xs font-medium text-foreground">
                      Buscar gestionado
                    </label>
                    <Input
                      id="audit-history-search"
                      value={historyQuery}
                      onChange={(event) => setHistoryQuery(event.target.value)}
                      placeholder="Buscar por comercio o NIT..."
                      className="min-w-0 h-10"
                    />
                  </div>

                  <div className="grid w-[190px] max-w-[190px] shrink-0 gap-1.5">
                    <label htmlFor="audit-history-decision" className="text-xs font-medium text-foreground">
                      Estado del dictamen
                    </label>
                    <Select value={historyDecisionFilter} onValueChange={handleHistoryDecisionChange}>
                      <SelectTrigger id="audit-history-decision" className="h-10 w-full min-w-0 max-w-full">
                        <SelectValue placeholder="Todos los estados" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todos los estados</SelectItem>
                        <SelectItem value="APPROVED">Aprobados</SelectItem>
                        <SelectItem value="REJECTED">Rechazados</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid min-w-[200px] max-w-[240px] shrink-0 gap-1.5">
                    <label
                      htmlFor="audit-history-financial-entity"
                      className="text-xs font-medium text-foreground"
                    >
                      Entidad Financiera
                    </label>
                    <Select
                      value={historyFinancialEntity}
                      onValueChange={setHistoryFinancialEntity}
                    >
                      <SelectTrigger
                        id="audit-history-financial-entity"
                        className="h-10 w-full min-w-0 max-w-full"
                      >
                        <SelectValue placeholder="Todas las financieras" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todas las financieras</SelectItem>
                        {historyFinancialEntityOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid min-w-[200px] max-w-[240px] shrink-0 gap-1.5">
                    <label htmlFor="audit-history-advisor" className="text-xs font-medium text-foreground">
                      Asesor Responsable
                    </label>
                    <Select value={historyAdvisorFilter} onValueChange={setHistoryAdvisorFilter}>
                      <SelectTrigger id="audit-history-advisor" className="h-10 w-full min-w-0 max-w-full">
                        <SelectValue placeholder="Todos los asesores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Todos los asesores</SelectItem>
                        {advisorOptions.map((option) => (
                          <SelectItem key={option.id} value={option.label}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid w-40 max-w-40 shrink-0 gap-1.5">
                    <label htmlFor="audit-history-date-from" className="text-xs font-medium text-foreground">
                      Fecha desde
                    </label>
                    <Input
                      id="audit-history-date-from"
                      type="date"
                      value={historyDateFrom}
                      onChange={(event) => setHistoryDateFrom(event.target.value)}
                      className="h-10 w-40 min-w-0"
                      max={historyDateTo || undefined}
                    />
                  </div>

                  <div className="grid w-40 max-w-40 shrink-0 gap-1.5">
                    <label htmlFor="audit-history-date-to" className="text-xs font-medium text-foreground">
                      Fecha hasta
                    </label>
                    <Input
                      id="audit-history-date-to"
                      type="date"
                      value={historyDateTo}
                      onChange={(event) => setHistoryDateTo(event.target.value)}
                      className="h-10 w-40 min-w-0"
                      min={historyDateFrom || undefined}
                    />
                  </div>
                </div>

                <div className="ml-auto flex flex-row items-center gap-2 self-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 gap-2 whitespace-nowrap"
                    onClick={handleClearHistoryFilters}
                    disabled={!hasActiveHistoryFilters}
                  >
                    <RotateCcw className="h-4 w-4" />
                    Limpiar Filtros
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 gap-2 whitespace-nowrap"
                    onClick={handleHistoryExport}
                  >
                    <Download className="h-4 w-4" />
                    Exportar a Excel
                  </Button>
                </div>
              </div>
            </div>

            {filteredHistoryRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background p-6 text-sm text-muted-foreground">
                No hay expedientes gestionados que coincidan con los filtros actuales.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>
                    Mostrando {(safeHistoryPage - 1) * AUDIT_PAGE_SIZE + 1} -{" "}
                    {Math.min(safeHistoryPage * AUDIT_PAGE_SIZE, filteredHistoryRows.length)} de{" "}
                    {filteredHistoryRows.length} expediente{filteredHistoryRows.length === 1 ? "" : "s"} en el histórico
                  </span>
                </div>

                <div className="space-y-3 sm:hidden">
                  {paginatedHistoryRows.map((row) => (
                    <div key={row.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground">{row.businessName}</div>
                          <div className="mt-1 text-sm font-mono text-muted-foreground">{row.nit}</div>
                        </div>
                        <Badge variant="outline" className={getHistoryDecisionBadgeClassName(row.decision)}>
                          {row.decisionLabel}
                        </Badge>
                      </div>

                      <div className="mt-3 grid gap-2 text-sm">
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Financiera</span>
                          <span className="font-medium text-foreground">
                            {getFinancialEntityLabel(row.financialEntity)}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Asesor responsable</span>
                          <span className="text-right font-medium text-foreground">
                            {row.auditAdvisorResponsible}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-3 rounded-lg bg-muted/30 px-3 py-2">
                          <span className="text-muted-foreground">Gestionado</span>
                          <span className="font-medium text-foreground">{formatManagedAtLabel(row.managedAt)}</span>
                        </div>
                        <div className="rounded-lg bg-muted/30 px-3 py-2">
                          <div className="text-muted-foreground">Motivo de rechazo</div>
                          <div className="mt-1">
                            <RejectionReasonDialog
                              rejectionReason={row.decision === "REJECTED" ? row.rejectionReason : null}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden w-full overflow-x-auto sm:block">
                  <Table className="min-w-[1240px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Comercio</TableHead>
                        <TableHead>NIT</TableHead>
                        <TableHead>Financiera</TableHead>
                        <TableHead>Asesor Responsable</TableHead>
                        <TableHead>Estado final</TableHead>
                        <TableHead>Motivo de rechazo</TableHead>
                        <TableHead>Gestionado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedHistoryRows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="font-medium">{row.businessName}</TableCell>
                          <TableCell className="font-mono text-sm">{row.nit}</TableCell>
                          <TableCell>{getFinancialEntityLabel(row.financialEntity)}</TableCell>
                          <TableCell>{row.auditAdvisorResponsible}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={getHistoryDecisionBadgeClassName(row.decision)}>
                              {row.decisionLabel}
                            </Badge>
                          </TableCell>
                          <TableCell className="w-[340px]">
                            <RejectionReasonDialog
                              rejectionReason={row.decision === "REJECTED" ? row.rejectionReason : null}
                            />
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {formatManagedAtLabel(row.managedAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  currentPage={safeHistoryPage}
                  totalPages={totalHistoryPages}
                  onPageChange={setHistoryCurrentPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
