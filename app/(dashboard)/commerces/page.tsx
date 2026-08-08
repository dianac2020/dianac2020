import prisma from "@/lib/prisma";
import { AdvisorCommerceOnboardingDialog } from "@/components/commerces/advisor-commerce-onboarding-dialog";
import { CommercesList } from "@/components/commerces/commerces-list";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { buildAdvisorDisplayLabel } from "@/lib/advisors";
import { ADVISOR_COMPATIBLE_ROLES, isAdvisorRole } from "@/lib/role-access";
import {
  DEFAULT_FINANCIAL_ENTITY,
  FINANCIAL_ENTITY_OPTIONS,
  mergeFinancialEntityFilterOptions,
  type FinancialEntityFilterOption,
} from "@/lib/financial-entities";

const COMMERCES_PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "ALL", label: "Todos" },
  { value: "PENDING", label: "Pendiente" },
  { value: "ACTIVE", label: "Activo" },
  { value: "REJECTED", label: "Rechazado" },
  { value: "APPROVED", label: "Listo para Contrato" },
] as const;

const STAGE_OPTIONS = [
  { value: "ALL", label: "Todas" },
  { value: "Validación Supervisor del Contrato", label: "Validación Supervisor del Contrato" },
  { value: "Validación Jurídica", label: "Validación Jurídica" },
  { value: "Creación de Contrato MF", label: "Creación de Contrato MF" },
  { value: "Listo para Contrato", label: "Listo para Contrato" },
] as const;

export default async function CommercesPage({
  searchParams,
}: {
  searchParams?: Promise<{ status?: string; q?: string; stage?: string; page?: string }> | { status?: string; q?: string; stage?: string; page?: string };
}) {
  const resolvedSearchParams = searchParams ? await Promise.resolve(searchParams) : undefined;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "OFICIAL_CUMPLIMIENTO") redirect("/overview");
  if (user.role === "GESTOR_FINANCIERO") redirect("/contracts");
  if (user.role === "ALIADO_AVANTI") redirect("/avanti/dashboard");

  const rawStatus = resolvedSearchParams?.status?.toUpperCase();
  const statusFilter =
    rawStatus === "APPROVED" || rawStatus === "PENDING" || rawStatus === "REJECTED" || rawStatus === "ACTIVE"
      ? (rawStatus as "APPROVED" | "PENDING" | "REJECTED" | "ACTIVE")
      : "ALL";
  const query = resolvedSearchParams?.q?.trim() ?? "";
  const rawStage = resolvedSearchParams?.stage?.trim() ?? "ALL";
  const stageFilter = STAGE_OPTIONS.some((option) => option.value === rawStage) ? rawStage : "ALL";
  const currentPage = Math.max(1, Number.parseInt(resolvedSearchParams?.page ?? "1", 10) || 1);

  const adminAdvisorOptions =
    user.role === "ADMIN" || user.role === "OPERADOR"
      ? (
          await prisma.user.findMany({
            where: {
              role: { in: [...ADVISOR_COMPATIBLE_ROLES] },
              active: true,
              codigoAsesor: { not: null },
            },
            select: {
              id: true,
              name: true,
              email: true,
              codigoAsesor: true,
            },
            orderBy: [{ name: "asc" }, { email: "asc" }],
          })
        )
          .map((advisor) => ({
            code: advisor.codigoAsesor?.trim() ?? "",
            label: buildAdvisorDisplayLabel(advisor),
          }))
          .filter((advisor) => Boolean(advisor.code))
      : [];

  const commerceScopeFilter = isAdvisorRole(user.role)
    ? {
        advisorOwnerId: user.id,
      }
    : undefined;

  const commerces = await prisma.commerce.findMany({
    where: {
      ...(commerceScopeFilter ?? {}),
    },
    include: {
      attachments: true,
      user: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const commercesWithAccessUrls = commerces.map((commerce) => ({
    ...commerce,
    redescuentoPct: Number(commerce.redescuentoPct),
    attachments: commerce.attachments.map((attachment) => ({
      ...attachment,
      originalUrl: attachment.url,
      url: `/api/commerce-attachments/${attachment.id}`,
    })),
  }));

  const commerceFinancialEntityDistinctValues = commerces
    .map((commerce) => (commerce.financialEntity || DEFAULT_FINANCIAL_ENTITY).trim())
    .filter((value) => Boolean(value));
  const mergedEntityOptions = mergeFinancialEntityFilterOptions(commerceFinancialEntityDistinctValues);
  const hasAllOption = mergedEntityOptions.some((option) => option.value === "ALL");
  const financialEntityOptions: FinancialEntityFilterOption[] = hasAllOption
    ? mergedEntityOptions
    : [{ value: "ALL", label: "Todas" } satisfies FinancialEntityFilterOption, ...mergedEntityOptions];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {isAdvisorRole(user.role) ? "Comercios" : "Comercios"}
          </h2>
          {isAdvisorRole(user.role) ? (
            <p className="text-sm text-muted-foreground">
              Gestiona la radicación de tus comercios y consulta el historial básico de los expedientes creados.
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {isAdvisorRole(user.role) && (
            <AdvisorCommerceOnboardingDialog
              currentUserId={user.id}
              currentAdvisorCode={user.codigoAsesor ?? null}
            />
          )}
          {(user.role === "ADMIN" || user.role === "OPERADOR") && (
            <AdvisorCommerceOnboardingDialog
              currentUserId={user.id}
              currentAdvisorCode={user.codigoAsesor ?? null}
              mode="ADMIN"
              advisorOptions={adminAdvisorOptions}
            />
          )}
        </div>
      </div>

      <CommercesList
        commerces={commercesWithAccessUrls}
        initialQuery={query}
        initialStatus={statusFilter}
        initialStage={stageFilter}
        initialPage={currentPage}
        pageSize={COMMERCES_PAGE_SIZE}
        statusOptions={STATUS_OPTIONS}
        stageOptions={STAGE_OPTIONS}
        financialEntityOptions={financialEntityOptions}
        userRole={user.role}
        currentUserId={user.id}
        currentAdvisorCode={user.codigoAsesor ?? null}
      />
    </div>
  );
}
