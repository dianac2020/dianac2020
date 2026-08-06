import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { getSaleSupportLinks } from "@/lib/ally-sales";
import { resolveSaleBusinessLine } from "@/lib/sale-business-lines";
import {
  getGlobalSaleSupportDefinitions,
  getItemSpecificSaleSupportDefinitions,
  getNormalizedSaleBusinessLines,
} from "@/lib/sale-radication";
import {
  FINANCIAL_ENTITY_OPTIONS,
  getFinancialEntityLabel,
  mergeFinancialEntityFilterOptions,
} from "@/lib/financial-entities";

const IVA_RATE = 0.19;
export const ADMIN_GENERAL_SALES_PAGE_SIZE = 10;

export const ADMIN_GENERAL_STATUS_OPTIONS = [
  { value: "ALL", label: "Todos" },
  { value: "RADICADO", label: "Radicado" },
  { value: "EN_VALIDACION", label: "En validación" },
  { value: "SOPORTES_OBSERVADOS", label: "Soportes observados" },
  { value: "PENDIENTE_LIQUIDACION", label: "Pendiente liquidación" },
  { value: "PAGADO", label: "Pagado" },
  { value: "BLOQUEADO", label: "Bloqueado" },
] as const;

export type AdminGeneralStatusCode = (typeof ADMIN_GENERAL_STATUS_OPTIONS)[number]["value"];

type AdminGeneralBusinessLineCode =
  | "MOVILIDAD"
  | "CONSTRUCCION"
  | "TECNOLOGIA"
  | "ELECTRODOMESTICOS"
  | "MIXTA"
  | "GENERAL";

type AdminGeneralBusinessLineTone = "violet" | "amber" | "blue" | "green" | "slate";
type AdminGeneralStatusTone = "blue" | "amber" | "red" | "green" | "slate";

type SaleLineItemRecord = {
  id: string;
  businessLine: string;
  description: string;
  reference: string | null;
  itemIdentifier: string | null;
  itemIdentifierLabel: string | null;
  quantity: number;
  unitValue: number;
  totalValue: number;
};

type SaleEvidenceRecord = {
  id: string;
  type: string;
  url: string;
  capturedAt: string;
  gpsLat: number | null;
  gpsLong: number | null;
};

export type AdminGeneralSalesFilters = {
  commerceId: string | null;
  businessLine: string;
  financialEntity: string;
  status: AdminGeneralStatusCode;
  from: string | null;
  to: string | null;
  page: number;
  pageSize: number;
};

export type AdminGeneralSalesKpis = {
  totalSalesFiled: number;
  activeCommercesWithSales: number;
  supportAlerts: number;
};

export type AdminGeneralSaleSupportDocument = {
  id: string;
  key: string;
  label: string;
  type: string | null;
  status: "VALIDO" | "FALTANTE";
  uploadedAt: string | null;
  href: string | null;
  url: string | null;
};

export type AdminGeneralSaleTimelineEvent = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  performedBy: string;
  performedByRole: string;
  performedAt: string;
  source: "COMERCIO" | "ADMIN" | "SUPERUSER" | "SISTEMA";
  comment: string;
};

export type AdminGeneralSaleDetail = {
  saleId: string;
  header: {
    transactionCode: string;
    status: {
      code: AdminGeneralStatusCode;
      label: string;
      tone: AdminGeneralStatusTone;
    };
    filedAt: string;
  };
  contact: {
    client: {
      fullName: string;
      documentNumber: string;
      phone: string | null;
      email: string | null;
      address: string | null;
      city: string | null;
      department: string | null;
      contractAccount: string | null;
    };
    commerce: {
      id: string;
      name: string;
      nit: string;
      city: string | null;
      department: string | null;
      businessLine: string;
      advisorName: string | null;
    };
    sale: {
      grossValue: number;
      netValueReadOnly: number;
      installments: number;
        paymentScheduledAt: string | null;
        paymentPaidAt: string | null;
    };
  };
  timeline: AdminGeneralSaleTimelineEvent[];
  supports: {
    summary: {
      totalRequired: number;
      available: number;
      missing: number;
      hasAlert: boolean;
    };
    global: AdminGeneralSaleSupportDocument[];
    items: Array<{
      itemId: string;
      itemIndex: number;
      businessLine: string;
      description: string;
      documents: AdminGeneralSaleSupportDocument[];
    }>;
  };
  superuserActions: {
    canForceStatusChange: boolean;
    canUnlockSale: boolean;
    allowedTargetStatuses: Array<{
      value: string;
      label: string;
    }>;
  };
};

export type AdminGeneralSalesRow = {
  id: string;
  transactionCode: string;
  commerce: {
    id: string;
    name: string;
    nit: string;
  };
  financialEntity: string;
  client: {
    fullName: string;
    documentNumber: string;
  };
  filedAt: string;
  saleTotal: number;
  netValueReadOnly: number;
  businessLine: {
    code: AdminGeneralBusinessLineCode;
    label: string;
    tone: AdminGeneralBusinessLineTone;
  };
  flowStatus: {
    code: AdminGeneralStatusCode;
    label: string;
    tone: AdminGeneralStatusTone;
  };
  supportSummary: {
    total: number;
    missing: number;
    alerts: number;
  };
  actions: {
    canView: boolean;
    canForceStatusChange: boolean;
    canUnlock: boolean;
  };
  detail: AdminGeneralSaleDetail;
};

export type AdminGeneralSalesExportRow = {
  "ID Transacción": string;
  Comercio: string;
  NIT: string;
  Financiera: string;
  Cliente: string;
  Documento: string;
  "Fecha Radicación": string;
  "Valor Total Venta": number;
  "Valor Neto Informativo": number;
  "Línea de Negocio": string;
  "Estado del Flujo": string;
  "Soportes Requeridos": number;
  "Soportes Disponibles": number;
  "Soportes Faltantes": number;
  "Cuenta Contrato": string;
  "Correo Cliente": string;
};

export type AdminGeneralSalesControlData = {
  meta: {
    viewerRole: string;
    permissions: {
      superuserSalesControl: boolean;
      canExportGeneralReport: boolean;
      canForceStatusChange: boolean;
      canUnlockSale: boolean;
    };
    generatedAt: string;
  };
  filters: {
    applied: AdminGeneralSalesFilters;
    options: {
      commerces: Array<{
        id: string;
        name: string;
        nit: string;
      }>;
      financialEntities: Array<{
        value: string;
        label: string;
      }>;
      businessLines: Array<{
        value: string;
        label: string;
      }>;
      statuses: Array<{
        value: string;
        label: string;
      }>;
    };
  };
  kpis: AdminGeneralSalesKpis;
  table: {
    pagination: {
      page: number;
      pageSize: number;
      totalItems: number;
      totalPages: number;
      hasPreviousPage: boolean;
      hasNextPage: boolean;
    };
    rows: AdminGeneralSalesRow[];
  };
  exportRows: AdminGeneralSalesExportRow[];
};

function normalizePositiveInteger(value: number | undefined, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(1, Math.floor(value ?? fallback));
}

function normalizeTrimmedString(value: string | null | undefined) {
  const trimmedValue = value?.trim();
  return trimmedValue ? trimmedValue : null;
}

function normalizeDateFilterStart(value: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000-05:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeDateFilterEnd(value: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T23:59:59.999-05:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function buildNetValueReadOnly(saleValue: number, redescuentoPct: number) {
  const automaticDiscountValue = saleValue * redescuentoPct;
  const discountVatValue = automaticDiscountValue * IVA_RATE;
  return saleValue - automaticDiscountValue - discountVatValue;
}

function getSaleLineItems(
  lineItems: SaleLineItemRecord[],
  commerceBusinessLine: string,
  fallbackProductName: string | null,
  saleValue: number,
  serial: string | null,
) {
  if (lineItems.length > 0) {
    return lineItems;
  }

  return [
    {
      id: "fallback-item",
      businessLine: commerceBusinessLine || "General",
      description: fallbackProductName || "Producto registrado",
      reference: null,
      itemIdentifier: serial,
      itemIdentifierLabel: serial ? "Serial" : null,
      quantity: 1,
      unitValue: saleValue,
      totalValue: saleValue,
    },
  ] satisfies SaleLineItemRecord[];
}

function getBusinessLineBadge(rawBusinessLines: string[]) {
  const normalized = getNormalizedSaleBusinessLines(rawBusinessLines);

  if (normalized.length > 1) {
    return {
      code: "MIXTA" as const,
      label: "Mixta",
      tone: "slate" as const,
    };
  }

  const resolved = resolveSaleBusinessLine(normalized[0] ?? rawBusinessLines[0] ?? "");
  if (!resolved) {
    return {
      code: "GENERAL" as const,
      label: rawBusinessLines[0] ?? "General",
      tone: "slate" as const,
    };
  }

  switch (resolved.value) {
    case "Movilidad":
      return { code: "MOVILIDAD" as const, label: resolved.label, tone: "violet" as const };
    case "Construcción":
      return { code: "CONSTRUCCION" as const, label: resolved.label, tone: "amber" as const };
    case "Tecnología":
      return { code: "TECNOLOGIA" as const, label: resolved.label, tone: "blue" as const };
    case "Electrodomésticos":
      return { code: "ELECTRODOMESTICOS" as const, label: resolved.label, tone: "green" as const };
    default:
      return { code: "GENERAL" as const, label: rawBusinessLines[0] ?? "General", tone: "slate" as const };
  }
}

function normalizeAdminStatus(
  rawStatus: string,
  supportSummary: { hasAlert: boolean },
): {
  code: Exclude<AdminGeneralStatusCode, "ALL">;
  label: string;
  tone: AdminGeneralStatusTone;
} {
  const normalizedStatus = rawStatus.trim().toLowerCase();

  if (normalizedStatus.includes("bloqueado")) {
    return { code: "BLOQUEADO", label: "Bloqueado", tone: "slate" };
  }

  if (
    normalizedStatus.includes("pagado") ||
    normalizedStatus.includes("pago registrado") ||
    normalizedStatus.includes("conciliado")
  ) {
    return { code: "PAGADO", label: "Pagado", tone: "green" };
  }

  if (
    normalizedStatus.includes("pendiente liquidacion") ||
    normalizedStatus.includes("pendiente liquidación") ||
    normalizedStatus.includes("pendiente pago") ||
    normalizedStatus.includes("por pagar") ||
    normalizedStatus.includes("liquidacion interna") ||
    normalizedStatus.includes("liquidación interna")
  ) {
    return { code: "PENDIENTE_LIQUIDACION", label: "Pendiente liquidación", tone: "amber" };
  }

  if (normalizedStatus.includes("en validacion") || normalizedStatus.includes("en validación")) {
    return { code: "EN_VALIDACION", label: "En validación", tone: "amber" };
  }

  if (normalizedStatus.includes("soportes observados")) {
    return { code: "SOPORTES_OBSERVADOS", label: "Soportes observados", tone: "red" };
  }

  if (supportSummary.hasAlert) {
    return { code: "SOPORTES_OBSERVADOS", label: "Soportes observados", tone: "red" };
  }

  return { code: "RADICADO", label: "Radicado", tone: "blue" };
}

function getEvidenceHref(evidenceId: string | null) {
  return evidenceId ? `/api/sale-evidences/${evidenceId}` : null;
}

function buildSupportDocuments(
  lineItems: SaleLineItemRecord[],
  evidences: SaleEvidenceRecord[],
) {
  const businessLines = lineItems.map((item) => item.businessLine);
  const globalDefinitions = getGlobalSaleSupportDefinitions(businessLines);
  const supportLinks = getSaleSupportLinks(
    evidences.map((evidence) => ({
      id: evidence.id,
      type: evidence.type,
      url: evidence.url,
      gpsLat: evidence.gpsLat,
      gpsLong: evidence.gpsLong,
    })),
  );
  const evidenceById = new Map(evidences.map((evidence) => [evidence.id, evidence]));
  const linksByKey = new Map<string, typeof supportLinks>();

  supportLinks.forEach((link) => {
    const current = linksByKey.get(link.key) ?? [];
    current.push(link);
    linksByKey.set(link.key, current);
  });

  const globalDocuments = globalDefinitions.map((definition) => {
    const matchedLink = (linksByKey.get(definition.key) ?? [])[0] ?? null;
    const evidence = matchedLink?.evidence?.id ? evidenceById.get(matchedLink.evidence.id) ?? null : null;

    return {
      id: matchedLink?.uniqueKey ?? `missing-${definition.key}`,
      key: definition.key,
      label: definition.label,
      type: evidence?.type ?? null,
      status: matchedLink ? ("VALIDO" as const) : ("FALTANTE" as const),
      uploadedAt: evidence?.capturedAt ?? null,
      href: getEvidenceHref(evidence?.id ?? null),
      url: evidence?.url ?? null,
    };
  });

  const itemSupportCursors = new Map<string, number>();
  const itemDocuments = lineItems.map((item, index) => {
    const definitions = getItemSpecificSaleSupportDefinitions(item.businessLine);
    const documents = definitions.map((definition) => {
      const currentOffset = itemSupportCursors.get(definition.key) ?? 0;
      const matchedLink = (linksByKey.get(definition.key) ?? [])[currentOffset] ?? null;
      const evidence = matchedLink?.evidence?.id ? evidenceById.get(matchedLink.evidence.id) ?? null : null;
      itemSupportCursors.set(definition.key, currentOffset + 1);

      return {
        id: matchedLink?.uniqueKey ?? `missing-${item.id}-${definition.key}`,
        key: definition.key,
        label: `${definition.label} ${index + 1}`,
        type: evidence?.type ?? null,
        status: matchedLink ? ("VALIDO" as const) : ("FALTANTE" as const),
        uploadedAt: evidence?.capturedAt ?? null,
        href: getEvidenceHref(evidence?.id ?? null),
        url: evidence?.url ?? null,
      };
    });

    return {
      itemId: item.id,
      itemIndex: index + 1,
      businessLine: item.businessLine,
      description: item.description,
      documents,
    };
  });

  const totalRequired = globalDocuments.length + itemDocuments.reduce((sum, item) => sum + item.documents.length, 0);
  const available =
    globalDocuments.filter((document) => document.status === "VALIDO").length +
    itemDocuments.reduce(
      (sum, item) => sum + item.documents.filter((document) => document.status === "VALIDO").length,
      0,
    );
  const missing = Math.max(0, totalRequired - available);

  return {
    summary: {
      totalRequired,
      available,
      missing,
      hasAlert: missing > 0,
    },
    global: globalDocuments,
    items: itemDocuments,
  };
}

function buildTimelineEvents(input: {
  saleId: string;
  createdAt: string;
  paymentScheduledAt: string | null;
  paymentPaidAt: string | null;
  operationalEvents: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    action: string;
    comment: string | null;
    performedByRole: string | null;
    createdAt: string;
    performedByUser: {
      name: string;
      email: string;
    } | null;
  }>;
  supportsSummary: {
    available: number;
    totalRequired: number;
  };
  latestEvidenceAt: string | null;
}) {
  const timeline: AdminGeneralSaleTimelineEvent[] = input.operationalEvents.map((event) => ({
    id: event.id,
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    performedBy: event.performedByUser?.name || event.performedByUser?.email || "Usuario interno",
    performedByRole: event.performedByRole || "SISTEMA",
    performedAt: event.createdAt,
    source:
      event.action === "UNLOCK"
        ? "SUPERUSER"
        : event.performedByRole === "COMERCIO"
          ? "COMERCIO"
          : event.performedByRole === "ADMIN"
            ? "ADMIN"
            : "SISTEMA",
    comment:
      event.comment ||
      (event.action === "FILED"
        ? "Venta radicada por el comercio."
        : event.action === "UNLOCK"
          ? "Registro desbloqueado para retomar el flujo."
          : "Estado operativo actualizado."),
  }));

  if (timeline.length === 0) {
    timeline.push({
      id: `${input.saleId}-filed`,
      fromStatus: null,
      toStatus: "PENDIENTE_RADICACION",
      performedBy: "Comercio aliado",
      performedByRole: "COMERCIO",
      performedAt: input.createdAt,
      source: "COMERCIO",
      comment: "Venta radicada por el comercio.",
    });
  }

  if (
    input.latestEvidenceAt &&
    input.supportsSummary.totalRequired > 0 &&
    input.supportsSummary.available >= input.supportsSummary.totalRequired
  ) {
    timeline.push({
      id: `${input.saleId}-supports-complete`,
      fromStatus: null,
      toStatus: "SOPORTES_COMPLETOS",
      performedBy: "Sistema",
      performedByRole: "SISTEMA",
      performedAt: input.latestEvidenceAt,
      source: "SISTEMA",
      comment: "Se completó la carga de soportes requeridos.",
    });
  }

  if (input.paymentScheduledAt) {
    timeline.push({
      id: `${input.saleId}-payment-scheduled`,
      fromStatus: null,
      toStatus: "PENDIENTE_LIQUIDACION",
      performedBy: "Sistema",
      performedByRole: "SISTEMA",
      performedAt: input.paymentScheduledAt,
      source: "SISTEMA",
      comment: "La venta entró en seguimiento operativo para liquidación.",
    });
  }

  if (input.paymentPaidAt) {
    timeline.push({
      id: `${input.saleId}-payment-paid`,
      fromStatus: null,
      toStatus: "PAGADO",
      performedBy: "Sistema",
      performedByRole: "SISTEMA",
      performedAt: input.paymentPaidAt,
      source: "SISTEMA",
      comment: "La venta fue marcada como pagada.",
    });
  }

  return timeline.sort((a, b) => new Date(a.performedAt).getTime() - new Date(b.performedAt).getTime());
}

function formatExportDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

function buildQueryWhere(filters: AdminGeneralSalesFilters) {
  const where: Prisma.SaleWhereInput = {};
  const dateFrom = normalizeDateFilterStart(filters.from);
  const dateTo = normalizeDateFilterEnd(filters.to);

  if (filters.commerceId) {
    where.commerceId = filters.commerceId;
  }

  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: dateFrom } : {}),
      ...(dateTo ? { lte: dateTo } : {}),
    };
  }

  if (filters.businessLine !== "ALL" && filters.businessLine !== "Mixta") {
    const resolvedBusinessLine = resolveSaleBusinessLine(filters.businessLine)?.value ?? filters.businessLine;
    where.OR = [
      { lineItems: { some: { businessLine: resolvedBusinessLine } } },
      {
        AND: [
          { lineItems: { none: {} } },
          { commerce: { businessLine: resolvedBusinessLine } },
        ],
      },
    ];
  }

  return where;
}

function buildMonthKpis(rows: AdminGeneralSalesRow[]) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const monthRows = rows.filter((row) => {
    const filedAt = new Date(row.filedAt);
    return filedAt >= monthStart && filedAt < monthEnd;
  });

  return {
    totalSalesFiled: monthRows.length,
    activeCommercesWithSales: new Set(monthRows.map((row) => row.commerce.id)).size,
    supportAlerts: monthRows.filter((row) => row.supportSummary.alerts > 0).length,
  } satisfies AdminGeneralSalesKpis;
}

function matchesStatusFilter(row: AdminGeneralSalesRow, status: AdminGeneralStatusCode) {
  return status === "ALL" ? true : row.flowStatus.code === status;
}

function matchesBusinessLineFilter(row: AdminGeneralSalesRow, businessLine: string) {
  if (businessLine === "ALL") {
    return true;
  }

  return row.businessLine.label.toLowerCase() === businessLine.toLowerCase();
}

function matchesFinancialEntityFilter(row: AdminGeneralSalesRow, financialEntity: string) {
  if (financialEntity === "ALL") return true;
  return row.financialEntity.toUpperCase() === financialEntity.toUpperCase();
}

export async function getAdminGeneralSalesControlData(input?: {
  commerceId?: string | null;
  businessLine?: string | null;
  financialEntity?: string | null;
  status?: string | null;
  from?: string | null;
  to?: string | null;
  page?: number;
  pageSize?: number;
  viewerRole?: string;
}) {
  const rawFinancialEntityFilter = normalizeTrimmedString(input?.financialEntity) ?? "";
  const normalizedFinancialEntityUpper = rawFinancialEntityFilter.toUpperCase();

  const filters: AdminGeneralSalesFilters = {
    commerceId: normalizeTrimmedString(input?.commerceId),
    businessLine: normalizeTrimmedString(input?.businessLine) || "ALL",
    financialEntity:
      normalizedFinancialEntityUpper.length > 0 && normalizedFinancialEntityUpper !== "ALL"
        ? rawFinancialEntityFilter
        : "ALL",
    status: (normalizeTrimmedString(input?.status) as AdminGeneralStatusCode | null) || "ALL",
    from: normalizeTrimmedString(input?.from),
    to: normalizeTrimmedString(input?.to),
    page: normalizePositiveInteger(input?.page, 1),
    pageSize: normalizePositiveInteger(input?.pageSize, ADMIN_GENERAL_SALES_PAGE_SIZE),
  };

  const [commerceOptions, sales, distinctFinancialEntityRecords] = await Promise.all([
    prisma.commerce.findMany({
      orderBy: {
        businessName: "asc",
      },
      select: {
        id: true,
        businessName: true,
        nit: true,
      },
    }),
    prisma.sale.findMany({
      where: buildQueryWhere(filters),
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        operationCode: true,
        createdAt: true,
        saleValue: true,
        installments: true,
        serial: true,
        financialEntity: true,
        paymentStatus: true,
        paymentScheduledAt: true,
        paymentPaidAt: true,
        commerce: {
          select: {
            id: true,
            businessName: true,
            nit: true,
            city: true,
            department: true,
            businessLine: true,
            redescuentoPct: true,
            advisorOwner: {
              select: {
                name: true,
              },
            },
          },
        },
        client: {
          select: {
            fullName: true,
            cc: true,
            phone: true,
            email: true,
            address: true,
            city: true,
            department: true,
            contractAccount: true,
          },
        },
        product: {
          select: {
            name: true,
          },
        },
        lineItems: {
          orderBy: {
            createdAt: "asc",
          },
          select: {
            id: true,
            businessLine: true,
            description: true,
            reference: true,
            itemIdentifier: true,
            itemIdentifierLabel: true,
            quantity: true,
            unitValue: true,
            totalValue: true,
          },
        },
        evidences: {
          orderBy: {
            capturedAt: "asc",
          },
          select: {
            id: true,
            type: true,
            url: true,
            capturedAt: true,
            gpsLat: true,
            gpsLong: true,
          },
        },
        operationalEvents: {
          orderBy: {
            createdAt: "asc",
          },
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            action: true,
            comment: true,
            performedByRole: true,
            createdAt: true,
            performedByUser: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
      },
    }),
    prisma.sale.findMany({
      distinct: ["financialEntity"],
      select: {
        financialEntity: true,
      },
    }),
  ]);

  const normalizedRows = sales.map((sale) => {
    const saleValue = Number(sale.saleValue);
    const lineItems = getSaleLineItems(
      sale.lineItems.map((item) => ({
        ...item,
        unitValue: Number(item.unitValue),
        totalValue: Number(item.totalValue),
      })),
      sale.commerce.businessLine,
      sale.product?.name ?? null,
      saleValue,
      sale.serial,
    );
    const evidences = sale.evidences.map((evidence) => ({
      id: evidence.id,
      type: evidence.type,
      url: evidence.url,
      capturedAt: evidence.capturedAt.toISOString(),
      gpsLat: evidence.gpsLat != null ? Number(evidence.gpsLat) : null,
      gpsLong: evidence.gpsLong != null ? Number(evidence.gpsLong) : null,
    }));
    const supports = buildSupportDocuments(lineItems, evidences);
    const businessLine = getBusinessLineBadge(lineItems.map((item) => item.businessLine));
    const flowStatus = normalizeAdminStatus(sale.paymentStatus, supports.summary);
    const netValueReadOnly = buildNetValueReadOnly(saleValue, Number(sale.commerce.redescuentoPct));
    const latestEvidenceAt = evidences.length > 0 ? evidences[evidences.length - 1]?.capturedAt ?? null : null;

    const detail: AdminGeneralSaleDetail = {
      saleId: sale.id,
      header: {
        transactionCode: sale.operationCode || `VTA-${sale.id.slice(0, 8).toUpperCase()}`,
        status: flowStatus,
        filedAt: sale.createdAt.toISOString(),
      },
      contact: {
        client: {
          fullName: sale.client.fullName,
          documentNumber: sale.client.cc,
          phone: sale.client.phone,
          email: sale.client.email,
          address: sale.client.address,
          city: sale.client.city,
          department: sale.client.department,
          contractAccount: sale.client.contractAccount,
        },
        commerce: {
          id: sale.commerce.id,
          name: sale.commerce.businessName,
          nit: sale.commerce.nit,
          city: sale.commerce.city,
          department: sale.commerce.department,
          businessLine: businessLine.label,
          advisorName: sale.commerce.advisorOwner?.name ?? null,
        },
        sale: {
          grossValue: saleValue,
          netValueReadOnly,
          installments: sale.installments,
          paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
          paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
        },
      },
      timeline: buildTimelineEvents({
        saleId: sale.id,
        createdAt: sale.createdAt.toISOString(),
        paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
        paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
        operationalEvents: sale.operationalEvents.map((event) => ({
          ...event,
          createdAt: event.createdAt.toISOString(),
        })),
        supportsSummary: supports.summary,
        latestEvidenceAt,
      }),
      supports,
      superuserActions: {
        canForceStatusChange: true,
        canUnlockSale: flowStatus.code === "BLOQUEADO" || supports.summary.hasAlert,
        allowedTargetStatuses: ADMIN_GENERAL_STATUS_OPTIONS.filter((option) => option.value !== "ALL").map(
          (option) => ({
            value: option.label,
            label: option.label,
          }),
        ),
      },
    };

    return {
      id: sale.id,
      transactionCode: detail.header.transactionCode,
      commerce: {
        id: sale.commerce.id,
        name: sale.commerce.businessName,
        nit: sale.commerce.nit,
      },
      financialEntity: sale.financialEntity,
      client: {
        fullName: sale.client.fullName,
        documentNumber: sale.client.cc,
      },
      filedAt: sale.createdAt.toISOString(),
      saleTotal: saleValue,
      netValueReadOnly,
      businessLine,
      flowStatus,
      supportSummary: {
        total: supports.summary.totalRequired,
        missing: supports.summary.missing,
        alerts: supports.summary.hasAlert ? 1 : 0,
      },
      actions: {
        canView: true,
        canForceStatusChange: true,
        canUnlock: detail.superuserActions.canUnlockSale,
      },
      detail,
    } satisfies AdminGeneralSalesRow;
  });

  const filteredRows = normalizedRows.filter(
    (row) =>
      matchesStatusFilter(row, filters.status) &&
      matchesBusinessLineFilter(row, filters.businessLine) &&
      matchesFinancialEntityFilter(row, filters.financialEntity),
  );
  const totalItems = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));
  const page = Math.min(filters.page, totalPages);
  const startIndex = (page - 1) * filters.pageSize;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + filters.pageSize);

  return {
    meta: {
      viewerRole: input?.viewerRole ?? "ADMIN",
      permissions: {
        superuserSalesControl: true,
        canExportGeneralReport: true,
        canForceStatusChange: true,
        canUnlockSale: true,
      },
      generatedAt: new Date().toISOString(),
    },
    filters: {
      applied: {
        ...filters,
        page,
      },
      options: {
        commerces: commerceOptions.map((commerce) => ({
          id: commerce.id,
          name: commerce.businessName,
          nit: commerce.nit,
        })),
        financialEntities: [
          { value: "ALL", label: "Todas" },
          ...mergeFinancialEntityFilterOptions(
            distinctFinancialEntityRecords
              .map((record) => record.financialEntity)
              .filter((value): value is string => Boolean(value)),
          ),
        ],
        businessLines: [
          { value: "ALL", label: "Todas" },
          { value: "Mixta", label: "Mixta" },
          { value: "Movilidad", label: "Movilidad" },
          { value: "Construcción", label: "Construcción" },
          { value: "Tecnología", label: "Tecnología" },
          { value: "Electrodomésticos", label: "Electrodomésticos" },
        ],
        statuses: ADMIN_GENERAL_STATUS_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        })),
      },
    },
    kpis: buildMonthKpis(filteredRows),
    table: {
      pagination: {
        page,
        pageSize: filters.pageSize,
        totalItems,
        totalPages,
        hasPreviousPage: page > 1,
        hasNextPage: page < totalPages,
      },
      rows: paginatedRows,
    },
    exportRows: filteredRows.map((row) => ({
      "ID Transacción": row.transactionCode,
      Comercio: row.commerce.name,
      NIT: row.commerce.nit,
      Financiera: getFinancialEntityLabel(row.financialEntity),
      Cliente: row.client.fullName,
      Documento: row.client.documentNumber,
      "Fecha Radicación": formatExportDate(row.filedAt),
      "Valor Total Venta": Math.round(row.saleTotal),
      "Valor Neto Informativo": Math.round(row.netValueReadOnly),
      "Línea de Negocio": row.businessLine.label,
      "Estado del Flujo": row.flowStatus.label,
      "Soportes Requeridos": row.detail.supports.summary.totalRequired,
      "Soportes Disponibles": row.detail.supports.summary.available,
      "Soportes Faltantes": row.detail.supports.summary.missing,
      "Cuenta Contrato": row.detail.contact.client.contractAccount ?? "",
      "Correo Cliente": row.detail.contact.client.email ?? "",
    })),
  } satisfies AdminGeneralSalesControlData;
}
