import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { buildAdvisorDisplayLabel } from "@/lib/advisors";
import { ADVISOR_COMPATIBLE_ROLES, isStandardAdvisor } from "@/lib/role-access";
import { AdminGeneralSalesControl } from "@/components/sales/admin-general-sales-control";
import { CommerceSalesPanel } from "@/components/sales/commerce-sales-panel";
import { FinanceSalesOverview } from "@/components/sales/finance-sales-overview";
import { getAdminGeneralSalesControlData } from "@/lib/admin-general-sales";
import { getCommerceSalesPortalData } from "@/lib/commerce-sales";
import { mergeFinancialEntityFilterOptions } from "@/lib/financial-entities";

export const dynamic = "force-dynamic";

export default async function SalesPage({
  searchParams,
}: {
  searchParams?:
    | Promise<{
        commerceId?: string | string[];
        businessLine?: string | string[];
        financialEntity?: string | string[];
        status?: string | string[];
        from?: string | string[];
        to?: string | string[];
        page?: string | string[];
      }>
    | {
        commerceId?: string | string[];
        businessLine?: string | string[];
        financialEntity?: string | string[];
        status?: string | string[];
        from?: string | string[];
        to?: string | string[];
        page?: string | string[];
      };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (isStandardAdvisor(user)) {
    redirect("/commerces");
  }
  if (!["ADMIN", "COMERCIO", "OPERADOR", "GESTOR_FINANCIERO"].includes(user.role)) {
    redirect("/overview");
  }

  const resolvedSearchParams = await searchParams;

  async function backfillSaleAdvisorOwnerIds() {
    try {
      await prisma.$executeRaw(
        Prisma.sql`UPDATE "Sale"
          SET "advisorOwnerId" = (
            SELECT "advisorOwnerId" FROM "Commerce" WHERE "Commerce"."id" = "Sale"."commerceId"
          )
          WHERE "advisorOwnerId" IS NULL
            AND "commerceId" IN (
              SELECT "id" FROM "Commerce" WHERE "advisorOwnerId" IS NOT NULL
            );`,
      );
    } catch {
      return;
    }
  }

  function getSearchParamValue(value: string | string[] | undefined) {
    return Array.isArray(value) ? value[0] : value;
  }

  function getPageValue(value: string | string[] | undefined) {
    const page = Number(getSearchParamValue(value));
    if (!Number.isFinite(page) || page < 1) {
      return 1;
    }
    return Math.floor(page);
  }

  const advisorDirectory = await prisma.user.findMany({
    where: {
      role: { in: [...ADVISOR_COMPATIBLE_ROLES] },
      active: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      codigoAsesor: true,
    },
    orderBy: [{ name: "asc" }, { email: "asc" }],
  });
  const advisorOptions = advisorDirectory.map((advisor) => ({
    id: advisor.id,
    label: buildAdvisorDisplayLabel(advisor),
  }));
  const localAdvisorOverride =
    process.env.NODE_ENV !== "production"
      ? advisorDirectory.find((advisor) => advisor.email.trim().toLowerCase() === "ibagirlsdevs@gmail.com") ?? null
      : null;

  function resolveSaleAdvisorOwner(
    current: { id: string; name: string; email: string; codigoAsesor: string | null } | null,
    saleIndex: number,
  ) {
    if (!localAdvisorOverride) {
      return current;
    }

    if (saleIndex >= 3) {
      return current;
    }

    if (current?.id === localAdvisorOverride.id) {
      return current;
    }

    return {
      id: localAdvisorOverride.id,
      name: localAdvisorOverride.name,
      email: localAdvisorOverride.email,
      codigoAsesor: localAdvisorOverride.codigoAsesor,
    };
  }

  if (user.role === "COMERCIO") {
    const commerceId = typeof user.commerceId === "string" ? user.commerceId.trim() : "";
    if (!commerceId) {
      redirect("/login");
    }

    const commerceData = await getCommerceSalesPortalData(commerceId);
    if (!commerceData) {
      redirect("/login");
    }

    const commerceEmail = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
    const linkedCommerces = commerceEmail
      ? (
          await prisma.commerce.findMany({
            where: {
              legalRepEmail: {
                not: null,
              },
            },
            select: {
              id: true,
              businessName: true,
              financialEntity: true,
              legalRepEmail: true,
            },
            orderBy: {
              businessName: "asc",
            },
          })
        )
          .filter((commerce) => commerce.legalRepEmail?.trim().toLowerCase() === commerceEmail)
          .map(({ id, businessName, financialEntity }) => ({
            id,
            businessName,
            financialEntity,
          }))
      : [];
    const commerceOptions = (() => {
      const fallback = [
        {
          id: commerceData.commerceId,
          businessName: commerceData.commerceName,
          financialEntity: commerceData.commerceFinancialEntity,
        },
      ];

      const candidates = linkedCommerces.length ? linkedCommerces : fallback;
      const unique = new Map<string, (typeof candidates)[number]>();
      for (const commerce of candidates) {
        unique.set(commerce.id, commerce);
      }
      return Array.from(unique.values());
    })();
    const commerceNameFromDb = commerceData.commerceName?.trim() || "";
    const userName = typeof user.name === "string" ? user.name.trim() : "";

    const TEST_COMMERCE_EMAIL = "comercio.prueba@appmototool.com";
    const BURNED_NAME = "comercio activado historico s.a.s";

    function sanitizeCommerceName(value: string) {
      const normalized = value.trim();
      if (!normalized) return "";
      if (normalized.toLowerCase() === BURNED_NAME) return "";

      if (commerceEmail === TEST_COMMERCE_EMAIL) {
        const withoutTestWord = normalized
          .replace(/\bpruebas?\b/gi, "")
          .replace(/\s{2,}/g, " ")
          .trim();
        if (!withoutTestWord) return "";
        if (withoutTestWord.toLowerCase() === "comercio") return "";
        if (/^comercio\s*$/i.test(withoutTestWord)) return "";
        if (/^comercio\s+pruebas?$/i.test(normalized)) return "";
        return withoutTestWord;
      }

      if (/^comercio\s+pruebas?$/i.test(normalized)) return "";

      return normalized;
    }

    const resolvedName = sanitizeCommerceName(commerceNameFromDb) || sanitizeCommerceName(userName);

    return (
      <CommerceSalesPanel
        commerceName={resolvedName}
        commerceId={commerceData.commerceId}
        commerceFinancialEntity={commerceData.commerceFinancialEntity}
        commerces={commerceOptions}
        sales={commerceData.sales}
      />
    );
  }

  if (user.role === "ADMIN") {
    const adminSalesData = await getAdminGeneralSalesControlData({
      commerceId: getSearchParamValue(resolvedSearchParams?.commerceId),
      businessLine: getSearchParamValue(resolvedSearchParams?.businessLine),
      financialEntity: getSearchParamValue(resolvedSearchParams?.financialEntity),
      status: getSearchParamValue(resolvedSearchParams?.status),
      from: getSearchParamValue(resolvedSearchParams?.from),
      to: getSearchParamValue(resolvedSearchParams?.to),
      page: getPageValue(resolvedSearchParams?.page),
      viewerRole: "ADMIN",
    });

    return <AdminGeneralSalesControl data={adminSalesData} />;
  }

  if (user.role === "GESTOR_FINANCIERO" || user.role === "OPERADOR") {
    await backfillSaleAdvisorOwnerIds();
    const [sales, distinctFinancialEntityRecords] = await Promise.all([
      prisma.sale.findMany({
        select: {
          id: true,
          createdAt: true,
          saleValue: true,
          installments: true,
          serial: true,
          financialEntity: true,
          paymentStatus: true,
          paymentScheduledAt: true,
          paymentPaidAt: true,
          advisorOwner: {
            select: {
              id: true,
              name: true,
              email: true,
              codigoAsesor: true,
            },
          },
          commerce: {
            select: {
              businessName: true,
              nit: true,
              avantiStatus: true,
              businessLine: true,
              bankName: true,
              bankAccountNumber: true,
              bankAccountType: true,
              redescuentoPct: true,
              advisorOwner: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  codigoAsesor: true,
                },
              },
            },
          },
          client: {
            select: {
              fullName: true,
              cc: true,
              address: true,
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
      prisma.sale.findMany({
        distinct: ["financialEntity"],
        select: {
          financialEntity: true,
        },
      }),
    ]);

    const financialEntityFilterOptions = mergeFinancialEntityFilterOptions(
      distinctFinancialEntityRecords
        .map((record) => record.financialEntity)
        .filter((value): value is string => Boolean(value)),
    );

    return (
      <FinanceSalesOverview
        viewerLabel={user.role === "OPERADOR" ? "Operador" : "Gestor Financiero"}
        advisorOptions={advisorOptions}
        financialEntityFilterOptions={financialEntityFilterOptions}
        sales={sales.map((sale, saleIndex) => {
          const advisorOwner = resolveSaleAdvisorOwner(
            sale.advisorOwner ?? sale.commerce.advisorOwner,
            saleIndex,
          );
          return {
          id: sale.id,
          createdAt: sale.createdAt.toISOString(),
          saleValue: Number(sale.saleValue),
          installments: sale.installments,
          serial: sale.serial,
          financialEntity: sale.financialEntity,
          paymentStatus: sale.paymentStatus,
          paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
          paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
          advisorOwner,
          commerce: {
            ...sale.commerce,
            redescuentoPct: Number(sale.commerce.redescuentoPct),
            advisorOwner,
          },
          client: sale.client,
          product: sale.product,
          lineItems: sale.lineItems.map((item) => ({
            ...item,
            unitValue: Number(item.unitValue),
            totalValue: Number(item.totalValue),
          })),
          evidences: sale.evidences.map((evidence) => ({
            ...evidence,
            gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
            gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
          })),
          };
        })}
      />
    );
  }

  const [sales, distinctFinancialEntityRecordsFallback] = await Promise.all([
    prisma.sale.findMany({
      select: {
        id: true,
        createdAt: true,
        saleValue: true,
        installments: true,
        serial: true,
        financialEntity: true,
        paymentStatus: true,
        paymentScheduledAt: true,
        paymentPaidAt: true,
        advisorOwner: {
          select: {
            id: true,
            name: true,
            email: true,
            codigoAsesor: true,
          },
        },
        commerce: {
          select: {
            businessName: true,
            nit: true,
            avantiStatus: true,
            businessLine: true,
            bankName: true,
            bankAccountNumber: true,
            bankAccountType: true,
            redescuentoPct: true,
            advisorOwner: {
              select: {
                id: true,
                name: true,
                email: true,
                codigoAsesor: true,
              },
            },
          },
        },
        client: {
          select: {
            fullName: true,
            cc: true,
            address: true,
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
    prisma.sale.findMany({
      distinct: ["financialEntity"],
      select: {
        financialEntity: true,
      },
    }),
  ]);

  const fallbackFinancialEntityFilterOptions = mergeFinancialEntityFilterOptions(
    distinctFinancialEntityRecordsFallback
      .map((record) => record.financialEntity)
      .filter((value): value is string => Boolean(value)),
  );

  return (
    <FinanceSalesOverview
      viewerLabel={user.role === "ADMIN" ? "Administrador" : "Operación"}
      advisorOptions={advisorOptions}
      financialEntityFilterOptions={fallbackFinancialEntityFilterOptions}
      sales={sales.map((sale, saleIndex) => {
        const advisorOwner = resolveSaleAdvisorOwner(sale.advisorOwner ?? sale.commerce.advisorOwner, saleIndex);
        return {
        id: sale.id,
        createdAt: sale.createdAt.toISOString(),
        saleValue: Number(sale.saleValue),
        installments: sale.installments,
        serial: sale.serial,
        financialEntity: sale.financialEntity,
        paymentStatus: sale.paymentStatus,
        paymentScheduledAt: sale.paymentScheduledAt?.toISOString() ?? null,
        paymentPaidAt: sale.paymentPaidAt?.toISOString() ?? null,
        advisorOwner,
        commerce: {
          ...sale.commerce,
          redescuentoPct: Number(sale.commerce.redescuentoPct),
          advisorOwner,
        },
        client: sale.client,
        product: sale.product,
        lineItems: sale.lineItems.map((item) => ({
          ...item,
          unitValue: Number(item.unitValue),
          totalValue: Number(item.totalValue),
        })),
        evidences: sale.evidences.map((evidence) => ({
          ...evidence,
          gpsLat: evidence.gpsLat ? Number(evidence.gpsLat) : null,
          gpsLong: evidence.gpsLong ? Number(evidence.gpsLong) : null,
        })),
        };
      })}
    />
  );
}
