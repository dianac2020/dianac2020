import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { ActivationHistoryBoard } from "@/components/contracts/activation-history-board";
import { COMMERCE_STAGE_COMPLETED } from "@/lib/commerce-flow";
import { isStandardAdvisor } from "@/lib/role-access";

const ACTIVATION_HISTORY_PAGE_SIZE = 10;

type SearchParams = Record<string, string | string[] | undefined>;

function getSearchParam(params: SearchParams, key: string) {
  const value = params[key];
  if (Array.isArray(value)) return value[0];
  return value;
}

function parsePositiveInt(value: string | undefined) {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function parseBogotaDateStart(value: string | undefined) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00-05:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function parseBogotaDateEnd(value: string | undefined) {
  if (!value) return null;
  const date = new Date(`${value}T23:59:59.999-05:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export default async function ActivationHistoryPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams> | SearchParams;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (isStandardAdvisor(user)) {
    redirect("/commerces");
  }

  if (!["GESTOR_FINANCIERO", "ADMIN"].includes(user.role)) {
    redirect("/overview");
  }

  const resolvedSearchParams =
    searchParams && typeof (searchParams as Promise<SearchParams>).then === "function"
      ? await (searchParams as Promise<SearchParams>)
      : (searchParams as SearchParams | undefined) || {};

  const query = (getSearchParam(resolvedSearchParams, "q") || "").trim();
  const from = getSearchParam(resolvedSearchParams, "from");
  const to = getSearchParam(resolvedSearchParams, "to");
  const requestedPage = parsePositiveInt(getSearchParam(resolvedSearchParams, "page")) ?? 1;

  const fromDate = parseBogotaDateStart(from);
  const toDate = parseBogotaDateEnd(to);

  const where: Prisma.CommerceWhereInput = {
    onboardingStep: COMMERCE_STAGE_COMPLETED,
    status: "ACTIVE",
    activatedAt: {
      not: null,
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    },
    contractUrl: {
      not: null,
    },
    ...(query
      ? {
          OR: [
            { commerceCode: { contains: query } },
            { businessName: { contains: query } },
            { nit: { contains: query } },
          ],
        }
      : {}),
  };

  const totalItems = await prisma.commerce.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / ACTIVATION_HISTORY_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, requestedPage), totalPages);
  const skip = (safePage - 1) * ACTIVATION_HISTORY_PAGE_SIZE;

  const activatedCommerces = await prisma.commerce.findMany({
    where,
    select: {
      id: true,
      commerceCode: true,
      businessName: true,
      nit: true,
      legalRep: true,
      businessLine: true,
      redescuentoPct: true,
      activatedAt: true,
      contractUrl: true,
      contractSignedIp: true,
    },
    orderBy: {
      activatedAt: "desc",
    },
    skip,
    take: ACTIVATION_HISTORY_PAGE_SIZE,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Historial de Activados</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Consulte el historial operativo de comercios activados y acceda a sus contratos asociados.
        </p>
      </div>

      <ActivationHistoryBoard
        rows={activatedCommerces.map((commerce) => ({
          id: commerce.id,
          commerceCode: commerce.commerceCode ?? null,
          businessName: commerce.businessName,
          nit: commerce.nit,
          legalRep: commerce.legalRep,
          businessLine: commerce.businessLine,
          redescuentoPct: Number(commerce.redescuentoPct),
          activatedAt: commerce.activatedAt?.toISOString() ?? null,
          contractUrl: commerce.contractUrl ?? null,
          contractSignedIp: commerce.contractSignedIp ?? null,
        }))}
        pagination={{
          page: safePage,
          pageSize: ACTIVATION_HISTORY_PAGE_SIZE,
          totalItems,
          totalPages,
        }}
        initialFilters={{
          query,
          from: fromDate && from ? from : "",
          to: toDate && to ? to : "",
        }}
      />
    </div>
  );
}
