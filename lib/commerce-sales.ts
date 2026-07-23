"use server";

import prisma from "@/lib/prisma";

const IVA_RATE = 0.19;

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

export async function getCommerceSalesPortalData(commerceId: string) {
  const trimmedCommerceId = commerceId.trim();
  if (!trimmedCommerceId) {
    return null;
  }

  const [commerce, sales] = await Promise.all([
    prisma.commerce.findUnique({
      where: { id: trimmedCommerceId },
      select: {
        id: true,
        businessName: true,
      },
    }),
    prisma.sale.findMany({
      where: { commerceId: trimmedCommerceId },
      select: {
        id: true,
        operationCode: true,
        createdAt: true,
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
        lineItems: true,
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

  return {
    commerceId: commerce.id,
    commerceName: commerce.businessName,
    sales: sales.map((sale) => {
      const normalizedSaleValue = Number(sale.saleValue);
      const { automaticDiscountValue, discountVatValue, netReceiveValue } =
        buildCommerceFinancialBreakdown(normalizedSaleValue, Number(sale.commerce.redescuentoPct));

      return {
        id: sale.id,
        operationCode: sale.operationCode,
        createdAt: sale.createdAt.toISOString(),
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
