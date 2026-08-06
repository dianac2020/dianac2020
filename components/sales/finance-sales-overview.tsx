"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import * as XLSX from "xlsx";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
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
import { getSaleSupportSummary } from "@/lib/ally-sales";
import type { AdvisorFilterOption } from "@/lib/advisors";
import { getCommerceAccountTypeLabel } from "@/lib/commerce-banking";
import {
  FINANCIAL_ENTITY_OPTIONS,
  getFinancialEntityLabel,
  type FinancialEntityFilterOption,
} from "@/lib/financial-entities";
import { toast } from "sonner";

type FinanceSale = {
  id: string;
  createdAt: string;
  saleValue: number;
  installments: number;
  serial: string | null;
  financialEntity: string;
  paymentStatus: string;
  paymentScheduledAt: string | null;
  paymentPaidAt: string | null;
  advisorOwner: { id: string; name: string; email: string; codigoAsesor: string | null } | null;
  commerce: {
    businessName: string;
    nit: string;
    avantiStatus: string;
    businessLine: string;
    bankName: string | null;
    bankAccountNumber: string | null;
    bankAccountType: string | null;
    redescuentoPct: number;
    advisorOwner: { id: string; name: string; email: string; codigoAsesor: string | null } | null;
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
  "Pendiente radicación",
  "Radicado",
  "Pendiente liquidación distribuidor",
  "Pendiente pago distribuidor",
  "Por pagar a comercio",
  "Pagado a comercio",
] as const;

function normalizePaymentStatus(status: string | null | undefined) {
  const normalized = status?.trim();
  if (!normalized) {
    return "";
  }

  switch (normalized.toLowerCase()) {
    case "pendiente_radicacion":
    case "pendiente de radicación":
    case "pendiente radicación":
    case "soportes observados":
    case "bloqueado":
      return "Pendiente radicación";
    case "en validacion":
    case "en validación":
      return "Radicado";
    case "liquidacion_interna":
    case "liquidación interna":
      return "Radicado";
    case "liquidación interna realizada":
      return "Pendiente pago distribuidor";
    case "pendiente de liquidación gasera":
    case "pendiente liquidación distribuidor":
    case "pendiente liquidacion":
    case "pendiente liquidación":
      return "Pendiente liquidación distribuidor";
    case "pendiente_transferencia":
    case "pendiente de transferencia":
    case "pendiente de transferencia ":
    case "pendiente pago distribuidor":
      return "Pendiente pago distribuidor";
    case "por pagar a comercio":
      return "Por pagar a comercio";
    case "pagada":
    case "pago registrado / conciliado":
    case "pagado a comercio":
    case "pagado":
      return "Pagado a comercio";
    case "en mora":
      return "Pendiente pago distribuidor";
    case "radicado":
      return "Radicado";
    default:
      return PAYMENT_STATUS_OPTIONS.includes(normalized as (typeof PAYMENT_STATUS_OPTIONS)[number])
        ? normalized
        : "Pendiente radicación";
  }
}

function getSupervisorLabel(avantiStatus: string) {
  return avantiStatus === "APPROVED" || avantiStatus === "REJECTED"
    ? "Supervisor de Contrato"
    : "Sin supervisor";
}

function getAdvisorLabel(advisor: FinanceSale["commerce"]["advisorOwner"]) {
  if (!advisor) {
    return "Sin asignar";
  }
  return (
    advisor.name?.trim() ||
    advisor.codigoAsesor?.trim() ||
    advisor.email?.trim() ||
    "Sin asignar"
  );
}

function getInitialPaymentStatus(sale: FinanceSale) {
  const normalizedStoredStatus = normalizePaymentStatus(sale.paymentStatus);
  if (normalizedStoredStatus) {
    return normalizedStoredStatus;
  }
  const supports = getSaleSupportSummary(sale.evidences);
  const hasSupports = Boolean(supports.clientIdPhoto) && Boolean(supports.productPhoto);
  return hasSupports ? "Radicado" : "Pendiente radicación";
}

function getPaymentStatusBadgeClass(status: string) {
  switch (status) {
    case "Pagado a comercio":
      return "border-green-200 bg-green-100 text-green-800";
    case "Por pagar a comercio":
      return "border-blue-200 bg-blue-100 text-blue-800";
    case "Pendiente pago distribuidor":
      return "border-orange-200 bg-orange-100 text-orange-800";
    case "Pendiente liquidación distribuidor":
      return "border-violet-200 bg-violet-100 text-violet-800";
    case "Radicado":
      return "border-cyan-200 bg-cyan-100 text-cyan-800";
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

function splitListValue(value: string) {
  return value
    .split("\n")
    .flatMap((part) => part.split("|"))
    .map((part) => part.trim())
    .filter(Boolean);
}

function buildProductCategoryLabels(sale: FinanceSale) {
  if (sale.lineItems.length > 0) {
    const unique = new Set<string>();
    const categories: string[] = [];

    for (const item of sale.lineItems) {
      for (const category of splitListValue(item.businessLine || "")) {
        const key = category.toLowerCase();
        if (unique.has(key)) continue;
        unique.add(key);
        categories.push(category);
      }
    }

    if (categories.length > 0) {
      return categories;
    }
  }

  const fallback = splitListValue(sale.commerce.businessLine || "");
  return fallback.length > 0 ? fallback : ["General"];
}

function buildProductLineLabels(sale: FinanceSale) {
  if (sale.lineItems.length > 0) {
    return sale.lineItems
      .flatMap((item) => splitListValue(`${item.quantity} x ${item.description}`))
      .filter(Boolean);
  }

  const details = splitListValue(sale.product?.name || "Producto no registrado");
  if (sale.serial?.trim()) {
    details.push(`Serial: ${sale.serial.trim()}`);
  }

  return details;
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

const IVA_RATE = 0.19;
const DEFAULT_ALCANOS_REDESCUENTO_PCT = 0.03;

function sanitizePercentInput(value: string) {
  const normalized = value.replace(",", ".").trim();
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_ALCANOS_REDESCUENTO_PCT;
  }
  return parsed / 100;
}

function getRedescuentoValue(saleValue: number, redescuentoPct: number) {
  return saleValue * redescuentoPct;
}

function getRedescuentoIvaValue(redescuentoValue: number) {
  return redescuentoValue * IVA_RATE;
}

function getTotalRedescuentoValue(saleValue: number, redescuentoPct: number) {
  const redescuentoValue = getRedescuentoValue(saleValue, redescuentoPct);
  const ivaValue = getRedescuentoIvaValue(redescuentoValue);
  return redescuentoValue + ivaValue;
}

function getTransferValue(saleValue: number, redescuentoPct: number) {
  return saleValue - getTotalRedescuentoValue(saleValue, redescuentoPct);
}

function buildConsolidatedPaymentRows(sales: FinanceSale[]) {
  const grouped = new Map<
    string,
    {
      businessName: string;
      nit: string;
      bankName: string | null;
      bankAccountNumber: string | null;
      bankAccountType: string | null;
      totalTransferValue: number;
      salesCount: number;
    }
  >();

  for (const sale of sales) {
    const current = grouped.get(sale.commerce.nit) ?? {
      businessName: sale.commerce.businessName,
      nit: sale.commerce.nit,
      bankName: sale.commerce.bankName,
      bankAccountNumber: sale.commerce.bankAccountNumber,
      bankAccountType: sale.commerce.bankAccountType,
      totalTransferValue: 0,
      salesCount: 0,
    };

    current.totalTransferValue += getTransferValue(sale.saleValue, sale.commerce.redescuentoPct);
    current.salesCount += 1;
    grouped.set(sale.commerce.nit, current);
  }

  return Array.from(grouped.values()).sort((a, b) => a.businessName.localeCompare(b.businessName, "es"));
}

function getBusinessUtilityValue(saleValue: number, commercePct: number, alcanosPct: number) {
  return Math.abs(
    getTotalRedescuentoValue(saleValue, commercePct) - getTotalRedescuentoValue(saleValue, alcanosPct),
  );
}

const commerceBlockHeadClassName =
  "bg-slate-50/90 text-center text-xs font-semibold uppercase tracking-wide text-slate-600";
const commerceBlockCellClassName = "align-middle bg-slate-50/55 py-4";
const alcanosBlockHeadClassName =
  "bg-emerald-50/90 text-center text-xs font-semibold uppercase tracking-wide text-emerald-700";
const alcanosBlockCellClassName = "align-middle bg-emerald-50/55 py-4";
const closingBlockHeadClassName =
  "bg-amber-50/90 text-center text-xs font-semibold uppercase tracking-wide text-amber-700";
const closingBlockCellClassName = "align-middle bg-amber-50/45 py-4 text-center";
const FINANCE_SALES_PAGE_SIZE = 10;
const IS_LOCAL_DEV = process.env.NODE_ENV !== "production";

export function FinanceSalesOverview({
  sales,
  advisorOptions,
  viewerLabel = "Gestor Financiero",
  financialEntityFilterOptions,
}: {
  sales: FinanceSale[];
  advisorOptions: AdvisorFilterOption[];
  viewerLabel?: string;
  financialEntityFilterOptions?: FinancialEntityFilterOption[];
}) {
  const [selectedCommerce, setSelectedCommerce] = useState<string>("ALL");
  const [selectedAdvisor, setSelectedAdvisor] = useState<string>("ALL");
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>("ALL");
  const [selectedFinancialEntity, setSelectedFinancialEntity] = useState<string>("ALL");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [paymentStatuses, setPaymentStatuses] = useState<Record<string, string>>({});
  const [paymentScheduledDates, setPaymentScheduledDates] = useState<Record<string, string>>({});
  const [paymentPaidDates, setPaymentPaidDates] = useState<Record<string, string>>({});
  const [alcanosRedescuentoInputs, setAlcanosRedescuentoInputs] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isSaving, startSaving] = useTransition();
  const dateFromRef = useRef<HTMLInputElement | null>(null);
  const dateToRef = useRef<HTMLInputElement | null>(null);

  const resolvedFinancialEntityFilterOptions: FinancialEntityFilterOption[] = useMemo(() => {
    if (financialEntityFilterOptions && financialEntityFilterOptions.length > 0) {
      return financialEntityFilterOptions;
    }
    return FINANCIAL_ENTITY_OPTIONS.filter((option) => option.value !== "OTRO").map((option) => ({
      value: option.value,
      label: option.label,
    }));
  }, [financialEntityFilterOptions]);

  function syncDateFrom(value: string) {
    setDateFrom(value);
  }

  function syncDateTo(value: string) {
    setDateTo(value);
  }

  function getResolvedPaymentStatus(sale: FinanceSale) {
    return paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
  }

  useEffect(() => {
    setPaymentStatuses((current) =>
      Object.fromEntries(sales.map((sale) => [sale.id, current[sale.id] || getInitialPaymentStatus(sale)])),
    );
    setPaymentScheduledDates((current) =>
      Object.fromEntries(
        sales.map((sale) => [sale.id, current[sale.id] || formatDateInput(sale.paymentScheduledAt)]),
      ),
    );
    setPaymentPaidDates((current) =>
      Object.fromEntries(
        sales.map((sale) => [sale.id, current[sale.id] || formatDateInput(sale.paymentPaidAt)]),
      ),
    );
    setAlcanosRedescuentoInputs((current) =>
      Object.fromEntries(
        sales.map((sale) => [sale.id, current[sale.id] || String(DEFAULT_ALCANOS_REDESCUENTO_PCT * 100)]),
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

  const supervisors = useMemo(() => {
    const unique = new Set<string>();
    sales.forEach((sale) => {
      unique.add(getSupervisorLabel(sale.commerce.avantiStatus));
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "es"));
  }, [sales]);

  const periodScopedSales = useMemo(() => {
    return sales.filter((sale) => {
      const matchesCommerce = selectedCommerce === "ALL" || sale.commerce.nit === selectedCommerce;
      const advisorId = (sale.advisorOwner ?? sale.commerce.advisorOwner)?.id ?? "UNASSIGNED";
      const matchesAdvisor = selectedAdvisor === "ALL" || advisorId === selectedAdvisor;
      const supervisorLabel = getSupervisorLabel(sale.commerce.avantiStatus);
      const matchesSupervisor = selectedSupervisor === "ALL" || supervisorLabel === selectedSupervisor;
      const matchesFinancialEntity =
        selectedFinancialEntity === "ALL" ||
        sale.financialEntity.toUpperCase() === selectedFinancialEntity.toUpperCase();
      const saleDate = new Date(sale.createdAt);
      const matchesFrom = !dateFrom || saleDate >= new Date(`${dateFrom}T00:00:00`);
      const matchesTo = !dateTo || saleDate <= new Date(`${dateTo}T23:59:59`);
      return (
        matchesCommerce &&
        matchesAdvisor &&
        matchesSupervisor &&
        matchesFinancialEntity &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [
    sales,
    selectedAdvisor,
    selectedCommerce,
    selectedSupervisor,
    selectedFinancialEntity,
    dateFrom,
    dateTo,
  ]);

  const filteredSales = useMemo(() => {
    return periodScopedSales.filter((sale) => {
      const operationalStatus = getResolvedPaymentStatus(sale);
      return selectedStatus === "ALL" || operationalStatus === selectedStatus;
    });
  }, [periodScopedSales, selectedStatus, paymentStatuses]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCommerce, selectedAdvisor, selectedSupervisor, selectedFinancialEntity, selectedStatus, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredSales.length / FINANCE_SALES_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const paginatedSales = useMemo(
    () =>
      filteredSales.slice(
        (safePage - 1) * FINANCE_SALES_PAGE_SIZE,
        safePage * FINANCE_SALES_PAGE_SIZE,
      ),
    [filteredSales, safePage],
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

  function handleGenerateMassPaymentFile() {
    const effectiveDateFrom = dateFrom || dateFromRef.current?.value || "";
    const effectiveDateTo = dateTo || dateToRef.current?.value || "";
    if (!effectiveDateFrom || !effectiveDateTo) {
      toast.error("Seleccione Fecha Desde y Fecha Hasta para generar el archivo plano");
      return;
    }

    if (filteredSales.length === 0) {
      toast.error("No hay ventas para exportar con los filtros seleccionados");
      return;
    }

    const missingBankingData = filteredSales.filter(
      (sale) => !sale.commerce.bankName || !sale.commerce.bankAccountNumber || !sale.commerce.bankAccountType,
    );
    if (!IS_LOCAL_DEV && missingBankingData.length > 0) {
      toast.error(
        `Faltan datos bancarios obligatorios en: ${missingBankingData
          .slice(0, 3)
          .map((sale) => sale.commerce.businessName)
          .join(", ")}${missingBankingData.length > 3 ? "..." : ""}`,
      );
      return;
    }

    const rows = filteredSales.map((sale) => {
      const paymentStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
      const paymentScheduledDate = paymentScheduledDates[sale.id] || formatDateInput(sale.paymentScheduledAt);
      const paymentPaidDate = paymentPaidDates[sale.id] || formatDateInput(sale.paymentPaidAt);

      const commerceRedescuentoPct = sale.commerce.redescuentoPct;
      const commerceRedescuentoValue = getRedescuentoValue(sale.saleValue, commerceRedescuentoPct);
      const commerceTransferValue = getTransferValue(sale.saleValue, commerceRedescuentoPct);

      const alcanosPct = sanitizePercentInput(
        alcanosRedescuentoInputs[sale.id] || String(DEFAULT_ALCANOS_REDESCUENTO_PCT * 100),
      );
      const alcanosRedescuentoValue = getRedescuentoValue(sale.saleValue, alcanosPct);
      const alcanosIvaValue = getRedescuentoIvaValue(alcanosRedescuentoValue);
      const alcanosTotalWithIva = getTotalRedescuentoValue(sale.saleValue, alcanosPct);
      const alcanosReceiveValue = getTransferValue(sale.saleValue, alcanosPct);
      const businessUtility = getBusinessUtilityValue(sale.saleValue, commerceRedescuentoPct, alcanosPct);

      return {
        "ID Transacción": buildTransactionCode(sale.id),
        Fecha: formatDate(sale.createdAt),
        Comercio: sale.commerce.businessName,
        NIT: sale.commerce.nit,
        Financiera: getFinancialEntityLabel(sale.financialEntity),
        "Asesor Comercial": getAdvisorLabel(sale.advisorOwner ?? sale.commerce.advisorOwner),
        Banco: sale.commerce.bankName,
        "Número de Cuenta": sale.commerce.bankAccountNumber,
        "Tipo de Cuenta": sale.commerce.bankAccountType
          ? getCommerceAccountTypeLabel(sale.commerce.bankAccountType)
          : null,
        "Valor Venta": sale.saleValue,
        "% Redescuento Comercio": commerceRedescuentoPct,
        "Valor Redescuento Comercio": commerceRedescuentoValue,
        "Valor Neto a Transferir Comercio": commerceTransferValue,
        "% Redescuento Alcanos": alcanosPct,
        "Valor Redescuento Alcanos": alcanosRedescuentoValue,
        "IVA Alcanos": alcanosIvaValue,
        "Total con IVA Alcanos": alcanosTotalWithIva,
        "Valor a Recibir Alcanos": alcanosReceiveValue,
        "Utilidad Negocio": businessUtility,
        "Estado de Pago": paymentStatus,
        "Fecha de Pago Programada": paymentScheduledDate || null,
        "Fecha de Pago Realizada": paymentPaidDate || null,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 16 },
      { wch: 22 },
      { wch: 34 },
      { wch: 16 },
      { wch: 18 },
      { wch: 24 },
      { wch: 20 },
      { wch: 22 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
      { wch: 26 },
      { wch: 18 },
      { wch: 22 },
      { wch: 16 },
      { wch: 20 },
      { wch: 22 },
      { wch: 18 },
      { wch: 24 },
      { wch: 22 },
      { wch: 22 },
    ];

    const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1");
    const currencyColumns = [9, 11, 12, 14, 15, 16, 17, 18];
    const percentColumns = [10, 13];

    for (let row = range.s.r + 1; row <= range.e.r; row += 1) {
      for (const column of currencyColumns) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: column });
        const cell = worksheet[cellAddress];
        if (cell) {
          cell.t = "n";
          cell.z = "#,##0";
        }
      }

      for (const column of percentColumns) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: column });
        const cell = worksheet[cellAddress];
        if (cell) {
          cell.t = "n";
          cell.z = "0.0%";
        }
      }
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Transacciones");
    XLSX.writeFile(workbook, `ventas-detalle-${effectiveDateFrom}-a-${effectiveDateTo}.xlsx`);
    toast.success("Archivo Excel generado con el detalle financiero completo de las transacciones filtradas");
  }

  const totals = useMemo(() => {
    return filteredSales.reduce(
      (acc, sale) => {
        acc.gross += sale.saleValue;
        acc.net += getTransferValue(sale.saleValue, sale.commerce.redescuentoPct);
        acc.transactions += 1;
        return acc;
      },
      { gross: 0, net: 0, transactions: 0 },
    );
  }, [filteredSales]);

  function persistOperationalState(
    saleId: string,
    paymentStatus: string,
    paymentScheduledDate: string,
    paymentPaidDate: string,
  ) {
    startSaving(async () => {
      const result = await updateSaleOperationalState({
        saleId,
        paymentStatus,
        paymentScheduledDate: paymentScheduledDate || null,
        paymentPaidDate: paymentPaidDate || null,
      });

      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar la conciliación");
        return;
      }

      toast.success("Estado operativo actualizado");
    });
  }

  function handleClearFilters() {
    setSelectedCommerce("ALL");
    setSelectedAdvisor("ALL");
    setSelectedSupervisor("ALL");
    setSelectedFinancialEntity("ALL");
    setSelectedStatus("ALL");
    syncDateFrom("");
    syncDateTo("");
    if (dateFromRef.current) dateFromRef.current.value = "";
    if (dateToRef.current) dateToRef.current.value = "";
    setCurrentPage(1);
  }

  function handleExportGeneralReport() {
    if (filteredSales.length === 0) {
      toast.error("No hay ventas para exportar con los filtros seleccionados");
      return;
    }

    const exportRows = filteredSales.map((sale) => {
      const paymentStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
      const saleDate = new Date(sale.createdAt);
      const formattedDate = saleDate.toLocaleDateString("es-CO", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      const businessLine =
        sale.lineItems.length > 0
          ? Array.from(new Set(sale.lineItems.map((item) => item.businessLine))).join(", ") || "Mixta"
          : sale.commerce.businessLine || "No registrada";

      return {
        "ID Transacción": buildTransactionCode(sale.id),
        Comercio: sale.commerce.businessName,
        NIT: sale.commerce.nit,
        Financiera: getFinancialEntityLabel(sale.financialEntity),
        Cliente: sale.client.fullName,
        Documento: sale.client.cc,
        "Fecha Radicación": formattedDate,
        "Valor Total Venta": Math.round(sale.saleValue),
        "Línea de Negocio": businessLine,
        "Estado de Liquidación": paymentStatus,
        "Asesor Comercial": getAdvisorLabel(sale.advisorOwner ?? sale.commerce.advisorOwner),
        "Cuenta Contrato": sale.client.contractAccount ?? "",
        "Correo Cliente": sale.client.email ?? "",
      };
    });

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const maxColumnWidths = Object.keys(exportRows[0] ?? {}).map((header) => ({
      wch: Math.max(
        header.length + 2,
        ...exportRows.map((row) => String(row[header as keyof typeof row] ?? "").length),
      ),
    }));
    worksheet["!cols"] = maxColumnWidths;
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ventas");

    const exportTimestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    XLSX.writeFile(workbook, `reporte-general-ventas-${exportTimestamp}.xlsx`);
    toast.success("Reporte general exportado correctamente", {
      description: `${exportRows.length} ventas exportadas.`,
    });
  }

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="grid gap-6 p-6 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <Badge variant="secondary">{viewerLabel}</Badge>
              <Button
                type="button"
                onClick={handleExportGeneralReport}
                className="shrink-0 whitespace-nowrap bg-sky-600 text-white hover:bg-sky-700"
              >
                Exportar Reporte General
              </Button>
            </div>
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
            <p className="mt-2 text-sm text-muted-foreground">
              Visualice la liquidación contigua del comercio y de Alcanos en una misma fila, con cálculo inmediato de utilidad del negocio.
            </p>
          </div>

          <div className="flex w-full flex-row flex-nowrap items-end gap-3 overflow-hidden">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Label>Comercio Aliado</Label>
              <Select value={selectedCommerce} onValueChange={setSelectedCommerce}>
                <SelectTrigger className="w-full min-w-0 overflow-hidden">
                  <SelectValue placeholder="Todos" className="block max-w-full truncate whitespace-nowrap" />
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

            <div className="flex min-w-0 flex-[1.6] flex-col gap-2">
              <Label>Asesor Comercial</Label>
              <Select value={selectedAdvisor} onValueChange={setSelectedAdvisor}>
                <SelectTrigger className="w-full min-w-0 overflow-hidden">
                  <SelectValue placeholder="Todos" className="block max-w-full truncate whitespace-nowrap" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {advisorOptions.map((advisor) => (
                    <SelectItem key={advisor.id} value={advisor.id}>
                      {advisor.label}
                    </SelectItem>
                  ))}
                  <SelectItem value="UNASSIGNED">Sin asignar</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Label>Supervisor</Label>
              <Select value={selectedSupervisor} onValueChange={setSelectedSupervisor}>
                <SelectTrigger className="w-full min-w-0 overflow-hidden">
                  <SelectValue placeholder="Todos" className="block max-w-full truncate whitespace-nowrap" />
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

            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Label>Financiera</Label>
              <Select value={selectedFinancialEntity} onValueChange={setSelectedFinancialEntity}>
                <SelectTrigger className="w-full min-w-0 overflow-hidden">
                  <SelectValue placeholder="Todos" className="block max-w-full truncate whitespace-nowrap" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  {resolvedFinancialEntityFilterOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Label>Estado de Liquidación</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-full min-w-0 overflow-hidden">
                  <SelectValue placeholder="Todos" className="block max-w-full truncate whitespace-nowrap" />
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

            <div className="flex w-[160px] shrink-0 flex-col gap-2">
              <Label>Fecha Desde</Label>
              <Input
                ref={dateFromRef}
                type="date"
                value={dateFrom}
                onChange={(event) => syncDateFrom(event.target.value)}
                onInput={(event) => syncDateFrom((event.target as HTMLInputElement).value)}
              />
            </div>

            <div className="flex w-[160px] shrink-0 flex-col gap-2">
              <Label>Fecha Hasta</Label>
              <Input
                ref={dateToRef}
                type="date"
                value={dateTo}
                onChange={(event) => syncDateTo(event.target.value)}
                onInput={(event) => syncDateTo((event.target as HTMLInputElement).value)}
              />
            </div>

            <div className="shrink-0">
              <Button
                type="button"
                variant="outline"
                className="mt-6 h-10 gap-2 whitespace-nowrap"
                onClick={handleClearFilters}
              >
                <RotateCcw className="h-4 w-4" />
                Limpiar filtros
              </Button>
            </div>
          </div>

          {viewerLabel === "Gestor Financiero" && (
            <div className="flex flex-col gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-emerald-800">Transferencias masivas a comercios</p>
                <p className="text-sm text-emerald-700">
                  Exporta el detalle individual de todas las transacciones filtradas dentro del período seleccionado.
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  {filteredSales.length} transacciones filtradas
                </p>
              </div>
              <Button type="button" onClick={handleGenerateMassPaymentFile} className="lg:min-w-[240px]">
                Generar archivo plano (.xlsx)
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {filteredSales.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              No hay ventas para los filtros seleccionados.
            </div>
          ) : (
            <>
              <div className="w-full overflow-x-auto">
                <Table className="w-full min-w-[3980px]">
                  <TableHeader>
                  <TableRow>
                    <TableHead colSpan={9} className="bg-background text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Identificación y trazabilidad
                    </TableHead>
                    <TableHead colSpan={6} className="min-w-[1080px] bg-slate-50 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Subtabla Comercio
                    </TableHead>
                    <TableHead colSpan={6} className="min-w-[1180px] bg-emerald-50 text-center text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      Subtabla Alcanos
                    </TableHead>
                    <TableHead colSpan={5} className="min-w-[1180px] bg-amber-50 text-center text-xs font-semibold uppercase tracking-wide text-amber-700">
                      Cierre Operativo
                    </TableHead>
                  </TableRow>
                  <TableRow>
                    <TableHead className="sticky left-0 z-30 min-w-[170px] bg-background">ID Transacción</TableHead>
                    <TableHead className="min-w-[180px] whitespace-nowrap">Fecha</TableHead>
                    <TableHead className="min-w-[260px]">Comercio Aliado</TableHead>
                    <TableHead className="min-w-[160px]">Financiera</TableHead>
                    <TableHead className="min-w-[220px]">Asesor Comercial</TableHead>
                    <TableHead className="min-w-[220px]">Cliente</TableHead>
                    <TableHead className="min-w-[170px]">Documento</TableHead>
                    <TableHead className="min-w-[170px]">Cuenta Contrato</TableHead>
                    <TableHead className="min-w-[240px]">Resumen de Compra</TableHead>
                    <TableHead className={`min-w-[140px] ${commerceBlockHeadClassName}`}>Valor venta</TableHead>
                    <TableHead className={`min-w-[150px] ${commerceBlockHeadClassName}`}>% redescuento</TableHead>
                    <TableHead className={`min-w-[140px] ${commerceBlockHeadClassName}`}>Valor redescuento</TableHead>
                    <TableHead className={`min-w-[140px] ${commerceBlockHeadClassName}`}>IVA</TableHead>
                    <TableHead className={`min-w-[140px] ${commerceBlockHeadClassName}`}>Total redescuento</TableHead>
                    <TableHead className={`min-w-[140px] ${commerceBlockHeadClassName}`}>Valor a transferir</TableHead>
                    <TableHead className={`min-w-[140px] ${alcanosBlockHeadClassName}`}>Valor venta</TableHead>
                    <TableHead className={`min-w-[180px] ${alcanosBlockHeadClassName}`}>% redescuento</TableHead>
                    <TableHead className={`min-w-[140px] ${alcanosBlockHeadClassName}`}>Valor redescuento Alcanos</TableHead>
                    <TableHead className={`min-w-[140px] ${alcanosBlockHeadClassName}`}>IVA Alcanos</TableHead>
                    <TableHead className={`min-w-[140px] ${alcanosBlockHeadClassName}`}>Total con IVA de Alcanos</TableHead>
                    <TableHead className={`min-w-[140px] ${alcanosBlockHeadClassName}`}>Valor a recibir</TableHead>
                    <TableHead className={`min-w-[140px] ${closingBlockHeadClassName}`}>Utilidad negocio</TableHead>
                    <TableHead className={`min-w-[200px] ${closingBlockHeadClassName}`}>Soportes</TableHead>
                    <TableHead className={`min-w-[250px] ${closingBlockHeadClassName}`}>Estado de Pago</TableHead>
                    <TableHead className={`min-w-[220px] ${closingBlockHeadClassName}`}>Fecha de pago programada</TableHead>
                    <TableHead className={`min-w-[220px] ${closingBlockHeadClassName}`}>Fecha de pago realizado</TableHead>
                  </TableRow>
                  </TableHeader>
                  <TableBody>
                  {paginatedSales.map((sale) => {
                    const paymentStatus = paymentStatuses[sale.id] || getInitialPaymentStatus(sale);
                    const supports = getSaleSupportSummary(sale.evidences);
                    const commerceRedescuentoValue = getRedescuentoValue(sale.saleValue, sale.commerce.redescuentoPct);
                    const commerceIvaValue = getRedescuentoIvaValue(commerceRedescuentoValue);
                    const commerceTotalRedescuento = commerceRedescuentoValue + commerceIvaValue;
                    const commerceTransferValue = sale.saleValue - commerceTotalRedescuento;
                    const alcanzosPct = sanitizePercentInput(alcanosRedescuentoInputs[sale.id] || "3");
                    const alcanosRedescuentoValue = getRedescuentoValue(sale.saleValue, alcanzosPct);
                    const alcanosIvaValue = getRedescuentoIvaValue(alcanosRedescuentoValue);
                    const alcanosTotalWithIva = alcanosRedescuentoValue + alcanosIvaValue;
                    const alcanosReceiveValue = sale.saleValue - alcanosTotalWithIva;
                    const businessUtility = getBusinessUtilityValue(
                      sale.saleValue,
                      sale.commerce.redescuentoPct,
                      alcanzosPct,
                    );
                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="sticky left-0 z-20 align-middle bg-background py-4 text-sm font-medium text-foreground">
                          {buildTransactionCode(sale.id)}
                        </TableCell>
                        <TableCell className="min-w-[180px] whitespace-nowrap align-middle py-4 text-sm text-muted-foreground">
                          {formatDate(sale.createdAt)}
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="font-medium text-foreground">{sale.commerce.businessName}</div>
                          <div className="text-xs text-muted-foreground">NIT {sale.commerce.nit}</div>
                        </TableCell>
                        <TableCell className="align-middle py-4 text-sm font-medium text-foreground">
                          {getFinancialEntityLabel(sale.financialEntity)}
                        </TableCell>
                        <TableCell className="align-middle py-4">
                          <div className="font-medium text-foreground">
                            {getAdvisorLabel(sale.advisorOwner ?? sale.commerce.advisorOwner)}
                          </div>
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
                        <TableCell className="align-middle py-4">
                          <div className="flex flex-wrap gap-1">
                            {buildProductCategoryLabels(sale).map((category) => (
                              <Badge key={category} variant="secondary" className="rounded-full px-2 py-0.5 text-[11px] font-medium">
                                {category}
                              </Badge>
                            ))}
                          </div>
                          <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                            {buildProductLineLabels(sale).map((line, index) => (
                              <div key={`${sale.id}-product-${index}`} className="leading-snug">
                                {line}
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} min-w-[140px] text-center text-base font-semibold text-foreground`}>
                          {formatCurrency(sale.saleValue)}
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} text-center text-sm font-medium text-foreground`}>
                          {formatPercent(sale.commerce.redescuentoPct)}
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} min-w-[140px] text-center text-sm text-slate-700`}>
                          {formatCurrency(commerceRedescuentoValue)}
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} min-w-[140px] text-center text-sm text-slate-700`}>
                          {formatCurrency(commerceIvaValue)}
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} min-w-[140px] border-r border-slate-200 text-center text-base font-semibold text-foreground`}>
                          {formatCurrency(commerceTotalRedescuento)}
                        </TableCell>
                        <TableCell className={`${commerceBlockCellClassName} min-w-[140px] border-r border-slate-300 text-center text-base font-bold text-emerald-700`}>
                          {formatCurrency(commerceTransferValue)}
                        </TableCell>
                        <TableCell className={`${alcanosBlockCellClassName} min-w-[140px] text-center text-base font-semibold text-foreground`}>
                          {formatCurrency(sale.saleValue)}
                        </TableCell>
                        <TableCell className={alcanosBlockCellClassName}>
                          <div className="flex w-[150px] items-center gap-2">
                            <Input
                              type="number"
                              min="0"
                              step="0.1"
                              value={alcanosRedescuentoInputs[sale.id] || "3"}
                              onChange={(event) =>
                                setAlcanosRedescuentoInputs((current) => ({
                                  ...current,
                                  [sale.id]: event.target.value,
                                }))
                              }
                              className="h-9 text-center"
                            />
                            <span className="text-xs text-muted-foreground">%</span>
                          </div>
                        </TableCell>
                        <TableCell className={`${alcanosBlockCellClassName} min-w-[140px] text-center text-sm text-slate-700`}>
                          {formatCurrency(alcanosRedescuentoValue)}
                        </TableCell>
                        <TableCell className={`${alcanosBlockCellClassName} min-w-[140px] text-center text-sm text-slate-700`}>
                          {formatCurrency(alcanosIvaValue)}
                        </TableCell>
                        <TableCell className={`${alcanosBlockCellClassName} min-w-[140px] border-r border-emerald-200 text-center text-base font-semibold text-foreground`}>
                          {formatCurrency(alcanosTotalWithIva)}
                        </TableCell>
                        <TableCell className={`${alcanosBlockCellClassName} min-w-[140px] border-r border-emerald-300 text-center text-base font-bold text-blue-700`}>
                          {formatCurrency(alcanosReceiveValue)}
                        </TableCell>
                        <TableCell className={`${closingBlockCellClassName} min-w-[140px] text-center text-base font-bold text-amber-700`}>
                          {formatCurrency(businessUtility)}
                        </TableCell>
                        <TableCell className={`${closingBlockCellClassName} min-w-[200px]`}>
                          <Dialog>
                            <DialogTrigger asChild>
                              <div className="flex justify-center">
                                <Button type="button" variant="outline" size="sm">
                                  Ver soportes
                                </Button>
                              </div>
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
                                <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                                  {buildProductLineLabels(sale).map((line, index) => (
                                    <div key={`${sale.id}-detail-${index}`} className="leading-snug">
                                      {line}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                        <TableCell className={`${closingBlockCellClassName} min-w-[250px]`}>
                          <div className="flex min-w-[220px] flex-col items-center justify-center gap-3">
                            <Select
                              value={paymentStatus}
                              onValueChange={(value) => {
                                setPaymentStatuses((current) => ({
                                  ...current,
                                  [sale.id]: value,
                                }));
                                persistOperationalState(
                                  sale.id,
                                  value,
                                  paymentScheduledDates[sale.id] || "",
                                  paymentPaidDates[sale.id] || "",
                                );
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
                          </div>
                        </TableCell>
                        <TableCell className={closingBlockCellClassName}>
                          <div className="flex min-w-[200px] flex-col items-center justify-center gap-2">
                            <Input
                              type="date"
                              value={paymentScheduledDates[sale.id] || ""}
                              onChange={(event) =>
                                setPaymentScheduledDates((current) => ({
                                  ...current,
                                  [sale.id]: event.target.value,
                                }))
                              }
                              onBlur={(event) =>
                                persistOperationalState(
                                  sale.id,
                                  paymentStatuses[sale.id] || getInitialPaymentStatus(sale),
                                  event.target.value,
                                  paymentPaidDates[sale.id] || "",
                                )
                              }
                              disabled={isSaving}
                              className="h-9 w-[190px] rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-none"
                            />
                            <span className="text-xs text-muted-foreground">
                              {paymentScheduledDates[sale.id] || "Sin programar"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className={closingBlockCellClassName}>
                          <div className="flex min-w-[200px] flex-col items-center justify-center gap-2">
                            <Input
                              type="date"
                              value={paymentPaidDates[sale.id] || ""}
                              onChange={(event) =>
                                setPaymentPaidDates((current) => ({
                                  ...current,
                                  [sale.id]: event.target.value,
                                }))
                              }
                              onBlur={(event) =>
                                persistOperationalState(
                                  sale.id,
                                  paymentStatuses[sale.id] || getInitialPaymentStatus(sale),
                                  paymentScheduledDates[sale.id] || "",
                                  event.target.value,
                                )
                              }
                              disabled={isSaving}
                              className="h-9 w-[190px] rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-none"
                            />
                            <span className="text-xs text-muted-foreground">
                              {paymentPaidDates[sale.id] || "Sin registrar"}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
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
