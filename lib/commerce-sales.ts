import prisma from "@/lib/prisma";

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

export async function getCommerceSalesPortalData(
  commerceId: string,
  options?: {
    page?: number;
    pageSize?: number;
  },
) {
  const trimmedCommerceId = commerceId.trim();
  if (!trimmedCommerceId) {
    return null;
  }

  const pageSize = normalizePositiveInteger(options?.pageSize, COMMERCE_SALES_PAGE_SIZE);
  const requestedPage = normalizePositiveInteger(options?.page, 1);

  const [commerce, totalCount] = await Promise.all([
    prisma.commerce.findUnique({
      where: { id: trimmedCommerceId },
      select: {
        id: true,
        businessName: true,
        financialEntity: true,
      },
    }),
    prisma.sale.count({
      where: { commerceId: trimmedCommerceId },
    }),
  ]);

  if (!commerce) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const sales = await prisma.sale.findMany({
    where: { commerceId: trimmedCommerceId },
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
    skip: offset,
    take: pageSize,
  });

  return {
    commerceId: commerce.id,
    commerceName: commerce.businessName,
    commerceFinancialEntity: commerce.financialEntity,
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages,
      hasPreviousPage: page > 1,
      hasNextPage: page < totalPages,
    } satisfies CommerceSalesPagination,
    sales: sales.map((sale) => {
      const normalizedSaleValue = Number(sale.saleValue);
      const { automaticDiscountValue, discountVatValue, netReceiveValue } =
        buildCommerceFinancialBreakdown(normalizedSaleValue, Number(sale.commerce.redescuentoPct));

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
