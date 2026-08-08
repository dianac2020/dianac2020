"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CommercesFilters } from "@/components/commerces/commerces-filters";
import { AdvisorCommerceCorrectionDialog } from "@/components/commerces/advisor-commerce-correction-dialog";
import { CommerceAdminActions } from "@/components/commerces/commerce-admin-actions";
import {
  COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED,
  COMMERCE_STATUS_CHANGES_REQUIRED,
  formatRedescuentoPercent,
  getCommerceStageBadgeClassName,
  getCommerceStageLabel,
  getCommerceStatusLabel,
} from "@/lib/commerce-flow";
import { getFinancialEntityLabel } from "@/lib/financial-entities";
import { isAdvisorRole } from "@/lib/role-access";
import { toast } from "sonner";
import { Download } from "lucide-react";

type FilterOption = {
  value: string;
  label: string;
};

type CommerceAttachmentItem = {
  id: string;
  type: string;
  url: string;
  originalUrl: string;
};

export type CommerceListItem = {
  id: string;
  nit: string;
  businessName: string;
  financialEntity: string | null;
  status: string;
  onboardingStep: string;
  rejectionReason: string | null;
  legalRep: string;
  legalRepEmail: string | null;
  businessLine: string;
  redescuentoPct: number;
  attachments: CommerceAttachmentItem[];
  createdAt?: string | Date | null;
};

type CommercesListProps = {
  commerces: CommerceListItem[];
  initialQuery: string;
  initialStatus: string;
  initialStage: string;
  initialPage: number;
  pageSize: number;
  statusOptions: readonly FilterOption[];
  stageOptions: readonly FilterOption[];
  financialEntityOptions: readonly FilterOption[];
  userRole: string;
  currentUserId: string;
  currentAdvisorCode: string | null;
};

function normalizeFilterText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function CommercesList({
  commerces,
  initialQuery,
  initialStatus,
  initialStage,
  initialPage,
  pageSize,
  statusOptions,
  stageOptions,
  financialEntityOptions,
  userRole,
  currentUserId,
  currentAdvisorCode,
}: CommercesListProps) {
  const advisorRole = isAdvisorRole(userRole);
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState(initialStatus);
  const [stage, setStage] = useState(initialStage);
  const [financialEntity, setFinancialEntity] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [filteredCommerces, setFilteredCommerces] = useState<CommerceListItem[]>(commerces);
  const [currentPage, setCurrentPage] = useState(Math.max(1, initialPage));

  const applyFilters = (
    event?: FormEvent<HTMLFormElement>,
    nextFilters?: {
      query: string;
      status: string;
      stage: string;
      financialEntity: string;
      dateFrom: string;
      dateTo: string;
    },
    resetPage = true,
  ) => {
    event?.preventDefault();

    const activeQuery = nextFilters?.query ?? query;
    const activeStatus = nextFilters?.status ?? status;
    const activeStage = nextFilters?.stage ?? stage;
    const activeFinancialEntity = nextFilters?.financialEntity ?? financialEntity;
    const activeDateFrom = nextFilters?.dateFrom ?? dateFrom;
    const activeDateTo = nextFilters?.dateTo ?? dateTo;
    const normalizedQuery = normalizeFilterText(activeQuery);
    const normalizedStage = normalizeFilterText(activeStage);
    const normalizedFinancialEntityFilter = normalizeFilterText(activeFinancialEntity);

    const fromDateObj = activeDateFrom ? new Date(activeDateFrom + "T00:00:00") : null;
    const toDateObj = activeDateTo ? new Date(activeDateTo + "T23:59:59.999") : null;

    const result = commerces.filter((commerce) => {
      const matchesQuery =
        !normalizedQuery ||
        normalizeFilterText(commerce.nit).includes(normalizedQuery) ||
        normalizeFilterText(commerce.businessName).includes(normalizedQuery);

      const matchesStatus = activeStatus === "ALL" || commerce.status === activeStatus;
      const commerceStage = normalizeFilterText(getCommerceStageLabel(commerce.onboardingStep, commerce.status));
      const matchesStage = activeStage === "ALL" || commerceStage === normalizedStage;

      const commerceFinancialEntity = normalizeFilterText(
        getFinancialEntityLabel(commerce.financialEntity ?? null),
      );
      const matchesFinancialEntity =
        activeFinancialEntity === "ALL" || commerceFinancialEntity === normalizedFinancialEntityFilter;

      const createdAt = commerce.createdAt ? new Date(commerce.createdAt) : null;
      const matchesFrom = !fromDateObj || (createdAt !== null && createdAt.getTime() >= fromDateObj.getTime());
      const matchesTo = !toDateObj || (createdAt !== null && createdAt.getTime() <= toDateObj.getTime());
      const matchesDates = matchesFrom && matchesTo;

      return matchesQuery && matchesStatus && matchesStage && matchesFinancialEntity && matchesDates;
    });

    setFilteredCommerces(result);
    if (resetPage) {
      setCurrentPage(1);
    }
  };

  const clearFilters = () => {
    setQuery("");
    setStatus("ALL");
    setStage("ALL");
    setFinancialEntity("ALL");
    setDateFrom("");
    setDateTo("");
    setFilteredCommerces(commerces);
    setCurrentPage(1);
  };

  useEffect(() => {
    const nextInitialPage = Math.max(1, initialPage);
    setQuery(initialQuery);
    setStatus(initialStatus);
    setStage(initialStage);
    setCurrentPage(nextInitialPage);
    applyFilters(undefined, {
      query: initialQuery,
      status: initialStatus,
      stage: initialStage,
      financialEntity: "ALL",
      dateFrom: "",
      dateTo: "",
    }, false);
  }, [commerces, initialPage, initialQuery, initialStage, initialStatus]);

  const totalCommerces = filteredCommerces.length;
  const totalPages = Math.max(1, Math.ceil(totalCommerces / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedCommerces = useMemo(
    () => filteredCommerces.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredCommerces, pageSize, safePage],
  );

  const handleExport = (format: "xlsx" | "csv") => {
    if (filteredCommerces.length === 0) {
      toast.error(`No hay comercios para exportar en formato ${format.toUpperCase()}`);
      return;
    }

    const exportRows = filteredCommerces.map((commerce) => ({
      NIT: commerce.nit,
      "Nombre Comercio": commerce.businessName,
      Financiera: getFinancialEntityLabel(commerce.financialEntity),
      Estado: getCommerceStatusLabel(commerce.status),
      Etapa: getCommerceStageLabel(commerce.onboardingStep, commerce.status),
      "Porcentaje de Redescuento": formatRedescuentoPercent(commerce.redescuentoPct),
      "Número de Documentos": commerce.attachments.length,
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    worksheet["!cols"] = [
      { wch: 18 },
      { wch: 36 },
      { wch: 18 },
      { wch: 22 },
      { wch: 32 },
      { wch: 24 },
      { wch: 22 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Comercios");

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `comercios-${today}.${format === "csv" ? "csv" : "xlsx"}`, {
      bookType: format,
    });
    toast.success(`Archivo ${format.toUpperCase()} generado correctamente`);
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <CommercesFilters
            query={query}
            status={status}
            stage={stage}
            financialEntity={financialEntity}
            dateFrom={dateFrom}
            dateTo={dateTo}
            statusOptions={statusOptions}
            stageOptions={stageOptions}
            financialEntityOptions={financialEntityOptions}
            onQueryChange={setQuery}
            onStatusChange={setStatus}
            onStageChange={setStage}
            onFinancialEntityChange={setFinancialEntity}
            onDateFromChange={setDateFrom}
            onDateToChange={setDateTo}
            onApply={applyFilters}
            onClear={clearFilters}
            onExport={advisorRole ? undefined : () => handleExport("xlsx")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>{advisorRole ? "Historial de Mis Comercios Radicados" : "Listado"}</CardTitle>
          {advisorRole ? (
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
          ) : null}
        </CardHeader>
        <CardContent>
          {filteredCommerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              {advisorRole
                ? "Aún no has radicado comercios. Usa el botón Registrar Nuevo Comercio para iniciar tu primer expediente."
                : "Aún no hay comercios disponibles con los filtros actuales."}
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Mostrando {(safePage - 1) * pageSize + 1}
                  {" - "}
                  {Math.min(safePage * pageSize, totalCommerces)} de {totalCommerces} comercios
                </span>
              </div>

              <div className="space-y-3 sm:hidden">
                {paginatedCommerces.map((commerce) => (
                  <div key={commerce.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="grid gap-3">
                      <div className="grid gap-1">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">NIT</span>
                        <span className="font-mono text-sm text-foreground">{commerce.nit}</span>
                      </div>
                      <div className="grid gap-1">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</span>
                        <span className="font-semibold text-foreground">{commerce.businessName}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge
                          variant="outline"
                          className={
                            commerce.status === "APPROVED" || commerce.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : commerce.status === COMMERCE_STATUS_CHANGES_REQUIRED
                                ? "bg-sky-50 text-sky-800 border-sky-200"
                                : commerce.status === "REJECTED"
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : "bg-amber-50 text-amber-900 border-amber-200"
                          }
                        >
                          {getCommerceStatusLabel(commerce.status)}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={getCommerceStageBadgeClassName(commerce.onboardingStep, commerce.status)}
                        >
                          {getCommerceStageLabel(commerce.onboardingStep, commerce.status)}
                        </Badge>
                        <Badge variant="outline" className="text-muted-foreground">
                          Financiera: {getFinancialEntityLabel(commerce.financialEntity)}
                        </Badge>
                        {!advisorRole ? (
                          <>
                            <Badge variant="outline" className="text-muted-foreground">
                              Redescuento: {formatRedescuentoPercent(commerce.redescuentoPct)}
                            </Badge>
                            <Badge variant="outline" className="text-muted-foreground">
                              Docs: {commerce.attachments.length}
                            </Badge>
                          </>
                        ) : null}
                      </div>
                      {advisorRole &&
                      commerce.status === COMMERCE_STATUS_CHANGES_REQUIRED &&
                      commerce.onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED ? (
                        <div className="border-t border-border pt-3">
                          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Acciones
                          </div>
                          <AdvisorCommerceCorrectionDialog
                            commerceId={commerce.id}
                            nit={commerce.nit}
                            businessName={commerce.businessName}
                            rejectionReason={commerce.rejectionReason}
                            attachments={commerce.attachments.map((attachment) => ({
                              type: attachment.type,
                              url: attachment.originalUrl,
                              accessUrl: attachment.url,
                            }))}
                            currentUserId={currentUserId}
                            currentAdvisorCode={currentAdvisorCode}
                          />
                        </div>
                      ) : null}
                      {!advisorRole ? (
                        <div className="border-t border-border pt-3">
                          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Acciones
                          </div>
                          <CommerceAdminActions
                            commerceId={commerce.id}
                            nit={commerce.nit}
                            businessName={commerce.businessName}
                            legalRep={commerce.legalRep}
                            legalRepEmail={commerce.legalRepEmail}
                            businessLine={commerce.businessLine}
                            initialRedescuentoPct={commerce.redescuentoPct}
                            attachments={commerce.attachments.map((attachment) => ({
                              id: attachment.id,
                              type: attachment.type,
                              url: attachment.url,
                            }))}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden w-full overflow-x-auto sm:block">
                <Table className="min-w-[980px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>NIT</TableHead>
                      <TableHead>Comercio</TableHead>
                      <TableHead>Financiera</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Etapa</TableHead>
                      {advisorRole && <TableHead>Acciones</TableHead>}
                      {!advisorRole && <TableHead>Redescuento</TableHead>}
                      {!advisorRole && <TableHead>Docs</TableHead>}
                      {!advisorRole && <TableHead className="text-center">Acciones</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedCommerces.map((commerce) => (
                      <TableRow key={commerce.id}>
                        <TableCell className="font-mono text-sm">{commerce.nit}</TableCell>
                        <TableCell className="font-medium">{commerce.businessName}</TableCell>
                        <TableCell>{getFinancialEntityLabel(commerce.financialEntity)}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              commerce.status === "APPROVED" || commerce.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : commerce.status === COMMERCE_STATUS_CHANGES_REQUIRED
                                  ? "bg-sky-50 text-sky-800 border-sky-200"
                                  : commerce.status === "REJECTED"
                                    ? "bg-rose-50 text-rose-800 border-rose-200"
                                    : "bg-amber-50 text-amber-900 border-amber-200"
                            }
                          >
                            {getCommerceStatusLabel(commerce.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={getCommerceStageBadgeClassName(commerce.onboardingStep, commerce.status)}
                          >
                            {getCommerceStageLabel(commerce.onboardingStep, commerce.status)}
                          </Badge>
                        </TableCell>
                        {advisorRole && (
                          <TableCell>
                            {commerce.status === COMMERCE_STATUS_CHANGES_REQUIRED &&
                            commerce.onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED ? (
                              <AdvisorCommerceCorrectionDialog
                                commerceId={commerce.id}
                                nit={commerce.nit}
                                businessName={commerce.businessName}
                                rejectionReason={commerce.rejectionReason}
                                attachments={commerce.attachments.map((attachment) => ({
                                  type: attachment.type,
                                  url: attachment.originalUrl,
                                  accessUrl: attachment.url,
                                }))}
                                currentUserId={currentUserId}
                                currentAdvisorCode={currentAdvisorCode}
                              />
                            ) : (
                              <span className="text-sm text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        )}
                        {!advisorRole && (
                          <TableCell>{formatRedescuentoPercent(commerce.redescuentoPct)}</TableCell>
                        )}
                        {!advisorRole && <TableCell>{commerce.attachments.length}</TableCell>}
                        {!advisorRole && (
                          <TableCell>
                            <div className="flex justify-center">
                              <CommerceAdminActions
                                commerceId={commerce.id}
                                nit={commerce.nit}
                                businessName={commerce.businessName}
                                legalRep={commerce.legalRep}
                                legalRepEmail={commerce.legalRepEmail}
                                businessLine={commerce.businessLine}
                                initialRedescuentoPct={commerce.redescuentoPct}
                                attachments={commerce.attachments.map((attachment) => ({
                                  id: attachment.id,
                                  type: attachment.type,
                                  url: attachment.url,
                                }))}
                              />
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-6 flex justify-end">
                <div className="flex items-center gap-2 text-sm">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    disabled={safePage <= 1}
                  >
                    Anterior
                  </Button>
                  <span className="min-w-[120px] text-center text-muted-foreground">
                    Página {safePage} de {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                    disabled={safePage >= totalPages}
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
