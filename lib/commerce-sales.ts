import prisma from "@/lib/prisma";
import {
  getFinancialEntityLabel,
  mergeFinancialEntityFilterOptions,
  type FinancialEntityFilterOption,
} from "@/lib/financial-entities";

const IVA_RATE = 0.19;
export const COMMERCE_SALES_PAGE_SIZE = 5;

function buildCommerceFinancialBreakdown(saleValue: number, redescuentoPct: number) {
  const automaticDiscountValue = saleValue * redescuentoPct;
  const discountVatValue = automaticDiscountValue * IVA_RATE;
  const netReceiveValue = saleValue - automaticDiscountValue - discountVatValue;

  return {
    automaticDiscountValue,
    discountVatValue,
    netReceiveValue,
  };
}

export type CommerceSale = {
  id: string;
  operationCode: string | null;
  createdAt: string;
  financialEntity: string;
  saleValue: number;
  automaticDiscountValue: number;
  discountVatValue: number;
  netReceiveValue: number;
  installments: number;
  serial: string | null;
  paymentStatus: string;
  paymentScheduledAt: string | null;
  paymentPaidAt: string | null;
  client: {
    fullName: string;
    cc: string;
    address: string | null;
    city: string | null;
    department: string | null;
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
    reference: string | null;
    itemIdentifier: string | null;
    itemIdentifierLabel: string | null;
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

export type CommerceSalesPagination = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
};

function normalizePositiveInteger(value: number | undefined, fallback: number) {
  if (!Number.isFinite(value)) {
    return fallback;
  }

  return Math.max(1, Math.floor(value ?? fallback));
}

function normalizeTrimmedString(value: string | null | undefined) {
  return value?.trim() ?? null;
}

function formatExportDate(dateISO: string) {
  const date = new Date(dateISO);
  return date.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function getCommerceSalesPortalData(
  commerceId: string,
  options?: {
    page?: number;
    pageSize?: number;
    financialEntity?: string | null;
  },
) {
  const trimmedCommerceId = commerceId.trim();
  if (!trimmedCommerceId) {
    return null;
  }

  const rawFinancialEntityFilter = normalizeTrimmedString(options?.financialEntity);
  const normalizedFinancialEntityUpper = rawFinancialEntityFilter?.toUpperCase() ?? "";
  const resolvedFinancialEntityFilter =
    normalizedFinancialEntityUpper.length > 0 && normalizedFinancialEntityUpper !== "ALL"
      ? rawFinancialEntityFilter
      : null;

  const pageSize = normalizePositiveInteger(options?.pageSize, COMMERCE_SALES_PAGE_SIZE);
  const requestedPage = normalizePositiveInteger(options?.page, 1);

  const saleWhereClause = {
    commerceId: trimmedCommerceId,
  };

  const [commerce, totalCount, distinctFinancialEntityRecords, allFilteredSales] = await Promise.all([
    prisma.commerce.findUnique({
      where: { id: trimmedCommerceId },
      select: {
        id: true,
        businessName: true,
        financialEntity: true,
      },
    }),
    prisma.sale.count({
      where: saleWhereClause,
    }),
    prisma.sale.findMany({
      distinct: ["financialEntity"],
      select: {
        financialEntity: true,
      },
      where: {
        commerceId: trimmedCommerceId,
      },
    }),
    prisma.sale.findMany({
      where: saleWhereClause,
      select: {
        id: true,
        operationCode: true,
        createdAt: true,
        financialEntity: true,
        saleValue: true,
        installments: true,
        serial: true,
        paymentStatus: true,
        paymentScheduledAt: true,
        paymentPaidAt: true,
        commerce: {
          select: {
            redescuentoPct: true,
          },
        },
        client: {
          select: {
            fullName: true,
            cc: true,
            address: true,
            city: true,
            department: true,
            phone: true,
            email: true,
            contractAccount: true,
          },
        },
        product: {
          select: {
            name: true,
          },
        },
        lineItems: {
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
          select: {
            id: true,
            type: true,
            url: true,
            gpsLat: true,
            gpsLong: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  if (!commerce) {
    return null;
  }

  const financialEntityFilterOptions: FinancialEntityFilterOption[] = mergeFinancialEntityFilterOptions(
    distinctFinancialEntityRecords
      .map((record) => record.financialEntity)
      .filter((value): value is string => Boolean(value)),
  );

  const normalizedAllFilteredSales = allFilteredSales.map((sale) => {
    const normalizedSaleValue = Number(sale.saleValue);
    const { automaticDiscountValue, discountVatValue, netReceiveValue } =
      buildCommerceFinancialBreakdown(normalizedSaleValue, Number(sale.commerce.redescuentoPct));
    const matchesFinancialEntity =
      resolvedFinancialEntityFilter == null ||
      (sale.financialEntity != null &&
        sale.financialEntity.toUpperCase() === resolvedFinancialEntityFilter.toUpperCase());
    return {
      sale,
      normalizedSaleValue,
      automaticDiscountValue,
      discountVatValue,
      netReceiveValue,
      matchesFinancialEntity,
    };
  });

  const filteredByFinancialEntitySales = normalizedAllFilteredSales.filter(
    (entry) => entry.matchesFinancialEntity,
  );

  const actualFilteredCount = filteredByFinancialEntitySales.length;
  const totalPages = Math.max(1, Math.ceil(actualFilteredCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const pagedFilteredEntries = filteredByFinancialEntitySales.slice(offset, offset + pageSize);

  const exportRows = filteredByFinancialEntitySales.map((entry) => {
    const { sale, normalizedSaleValue, automaticDiscountValue, discountVatValue, netReceiveValue } = entry;
    const businessLine =
      sale.lineItems.length > 0
        ? Array.from(new Set(sale.lineItems.map((item) => item.businessLine))).join(", ") || "Mixta"
        : "No registrada";

    return {
      "ID Transacción": sale.operationCode || `VTA-${sale.id.slice(0, 8).toUpperCase()}`,
      "Fecha Radicación": formatExportDate(sale.createdAt.toISOString()),
      Financiera: getFinancialEntityLabel(sale.financialEntity),
      Cliente: sale.client.fullName,
      Documento: sale.client.cc,
      "Celular Cliente": sale.client.phone ?? "",
      "Correo Cliente": sale.client.email ?? "",
      "Cuenta Contrato": sale.client.contractAccount ?? "",
      "Dirección Cliente": sale.client.address ?? "",
      "Ciudad Cliente":
        [sale.client.city, sale.client.department].filter(Boolean).join(", ") || "No registrada",
      "Línea de Negocio": businessLine,
      "Valor Total Venta": Math.round(normalizedSaleValue),
      "Descuento Automático": Math.round(automaticDiscountValue),
      "IVA Descuento": Math.round(discountVatValue),
      "Valor Neto a Recibir": Math.round(netReceiveValue),
      "No. Cuotas": sale.installments,
      "Estado de Liquidación": sale.paymentStatus,
    };
  });

  return {
    commerceId: commerce.id,
    commerceName: commerce.businessName,
    commerceFinancialEntity: commerce.financialEntity,
    filters: {
      applied: {
        financialEntity:
          normalizedFinancialEntityUpper === "ALL" ? "ALL" : resolvedFinancialEntityFilter ?? "ALL",
        page,
        pageSize,
      },
      options: {
        financialEntities: [
          { value: "ALL", label: "Todas" },
          ...financialEntityFilterOptions,
        ],
      },
    },
    pagination: {
      page,
      pageSize,
      totalCount: actualFilteredCount,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
    } satisfies CommerceSalesPagination,
    exportRows,
    sales: pagedFilteredEntries.map((entry) => {
      const sale = entry.sale;
      const normalizedSaleValue = entry.normalizedSaleValue;
      const automaticDiscountValue = entry.automaticDiscountValue;
      const discountVatValue = entry.discountVatValue;
      const netReceiveValue = entry.netReceiveValue;

      return {
        id: sale.id,
        operationCode: sale.operationCode,
        createdAt: sale.createdAt.toISOString(),
        financialEntity: sale.financialEntity,
        saleValue: normalizedSaleValue,
        automaticDiscountValue,
        discountVatValue,
        netReceiveValue,
        installments: sale.installments,
        serial: sale.serial,
        paymentStatus: sale.paymentStatus,
        paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
        paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
        client: sale.client,
        product: sale.product,
        lineItems: sale.lineItems.map((item) => ({
          ...item,
          unitValue: Number(item.unitValue),
          totalValue: Number(item.totalValue),
        })),
        evidences: sale.evidences.map((evidence) => ({
          ...evidence,
          gpsLat: evidence.gpsLat != null ? Number(evidence.gpsLat) : null,
          gpsLong: evidence.gpsLong != null ? Number(evidence.gpsLong) : null,
        })),
      };
    }) satisfies CommerceSale[],
  };
}
