import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { AuditBoard } from "@/components/approvals/audit-board";
import { buildAdvisorDisplayLabel } from "@/lib/advisors";
import { ADVISOR_COMPATIBLE_ROLES, isStandardAdvisor } from "@/lib/role-access";
import {
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMMERCE_STAGE_LEGAL_VALIDATION,
  COMMERCE_STATUS_ACTIVE,
  COMMERCE_STATUS_APPROVED,
  COMMERCE_STATUS_CHANGES_REQUIRED,
  COMMERCE_STATUS_REJECTED,
  getComplianceDecisionLabel,
  getCommerceStageBadgeClassName,
  getCommerceStageLabel,
} from "@/lib/commerce-flow";

function getWaitingDaysLabel(updatedAt: Date) {
  const now = Date.now();
  const updated = updatedAt.getTime();
  const diffInDays = Math.max(0, Math.floor((now - updated) / (1000 * 60 * 60 * 24)));

  return diffInDays === 0 ? "Hoy" : `${diffInDays} día${diffInDays === 1 ? "" : "s"}`;
}

function getAdvisorResponsibleLabel(
  advisorOwner?: { name?: string | null; email?: string | null; codigoAsesor?: string | null } | null,
) {
  if (!advisorOwner) {
    return "Sin asignar";
  }

  return buildAdvisorDisplayLabel(advisorOwner);
}

function getAuditStageLabel(onboardingStep: string, status: string) {
  const baseLabel = getCommerceStageLabel(onboardingStep, status);

  if (onboardingStep === COMMERCE_STAGE_LEGAL_VALIDATION) {
    return "Oficial de Cumplimiento / Validación Jurídica";
  }

  return baseLabel;
}

function getAuditScopeFilter(role: string) {
  if (role === "OFICIAL_CUMPLIMIENTO") {
    return {
      status: { in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_CHANGES_REQUIRED] },
      onboardingStep: { in: [COMMERCE_STAGE_LEGAL_VALIDATION] },
    };
  }

  return {
    OR: [
      {
        status: { in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_CHANGES_REQUIRED] },
        onboardingStep: { in: [COMMERCE_STAGE_LEGAL_VALIDATION] },
      },
      {
        status: { in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_APPROVED, COMMERCE_STATUS_REJECTED] },
        onboardingStep: COMMERCE_STAGE_FIELD_VALIDATION,
      },
    ],
    NOT: {
      status: COMMERCE_STATUS_ACTIVE,
    },
  };
}

type ApprovalsPageSearchParams = {
  tab?: string;
  decision?: string;
};

export default async function ApprovalsPage({
  searchParams,
}: {
  searchParams?: Promise<ApprovalsPageSearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (isStandardAdvisor(user)) redirect("/commerces");
  if (!["ADMIN", "OFICIAL_CUMPLIMIENTO"].includes(user.role)) {
    redirect("/overview");
  }
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialTab = resolvedSearchParams?.tab === "history" ? "history" : "process";
  const initialHistoryDecision =
    resolvedSearchParams?.decision === "APPROVED" || resolvedSearchParams?.decision === "REJECTED"
      ? resolvedSearchParams.decision
      : "ALL";

  const auditScopeFilter = getAuditScopeFilter(user.role);
  const managedHistoryFilter =
    user.role === "OFICIAL_CUMPLIMIENTO"
      ? {
          complianceReviewedById: user.id,
          complianceDecision: { not: null },
        }
      : {
          complianceDecision: { not: null },
        };

  const [advisorDirectory, commerces, resentCommerces, managedCommerces] = await Promise.all([
    prisma.user.findMany({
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
    }),
    prisma.commerce.findMany({
      where: auditScopeFilter,
      include: {
        attachments: true,
        advisorOwner: {
          select: {
            id: true,
            name: true,
            email: true,
            codigoAsesor: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.commerce.findMany({
      where: {
        status: COMMERCE_INITIAL_STATUS,
        onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
        rejectedAt: { not: null },
      },
      select: {
        id: true,
        businessName: true,
        nit: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
    prisma.commerce.findMany({
      where: managedHistoryFilter,
      select: {
        id: true,
        businessName: true,
        nit: true,
        complianceDecision: true,
        rejectionReason: true,
        complianceReviewedAt: true,
        financialEntity: true,
        advisorOwner: {
          select: {
            id: true,
            name: true,
            email: true,
            codigoAsesor: true,
          },
        },
      },
      orderBy: {
        complianceReviewedAt: "desc",
      },
    }),
  ]);

  const commercesWithAccessUrls = await Promise.all(
    commerces.map(async (commerce) => ({
      ...commerce,
      attachments: await Promise.all(
        commerce.attachments.map(async (attachment) => ({
          ...attachment,
          url: `/api/commerce-attachments/${attachment.id}`,
        })),
      ),
    })),
  );
  const advisorOptions = advisorDirectory.map((advisor) => ({
    id: advisor.id,
    label: buildAdvisorDisplayLabel(advisor),
  }));
  const auditRows = commercesWithAccessUrls.map((commerce) => {
    return {
      ...commerce,
      updatedAtKey: commerce.updatedAt ? new Date(commerce.updatedAt).toISOString() : null,
      auditBusinessName: commerce.businessName,
      auditStageLabel: getAuditStageLabel(commerce.onboardingStep, commerce.status),
      auditStageBadgeClassName: getCommerceStageBadgeClassName(commerce.onboardingStep, commerce.status),
      auditWaitingDaysLabel: getWaitingDaysLabel(commerce.updatedAt),
      auditAdvisorResponsible: getAdvisorResponsibleLabel(commerce.advisorOwner),
    };
  });

  const resentCommerceIds = new Set(resentCommerces.map((commerce) => commerce.id));

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Auditoría</h2>

      {user.role === "OFICIAL_CUMPLIMIENTO" && resentCommerces.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-amber-950">
              {resentCommerces.length === 1
                ? "Se reenvió 1 comercio para nueva revisión jurídica"
                : `Se reenviaron ${resentCommerces.length} comercios para nueva revisión jurídica`}
            </CardTitle>
          </CardHeader>
          {resentCommerces.length > 1 ? (
            <CardContent>
              <p className="text-sm text-amber-950/80">Los expedientes corregidos por el asesor ya regresaron a tu bandeja.</p>
            </CardContent>
          ) : null}
        </Card>
      )}

      <AuditBoard
        rows={auditRows.map((row) => ({
          id: row.id,
          advisorOwnerId: row.advisorOwner?.id ?? null,
          nit: row.nit,
          legalRep: row.legalRep,
          legalRepEmail: row.legalRepEmail,
          businessLine: row.businessLine,
          financialEntity: row.financialEntity ?? "ALCANOS",
          redescuentoPct: Number(row.redescuentoPct),
          rejectionReason: row.rejectionReason,
          advisorCorrectionNote: row.advisorCorrectionNote,
          onboardingStep: row.onboardingStep,
          attachments: row.attachments.map((attachment) => ({
            type: attachment.type,
            accessUrl: attachment.url,
          })),
          attachmentCount: row.attachments.length,
          auditBusinessName: row.auditBusinessName,
          auditStageLabel: row.auditStageLabel,
          auditStageBadgeClassName: row.auditStageBadgeClassName,
          auditWaitingDaysLabel: row.auditWaitingDaysLabel,
          auditAdvisorResponsible: row.auditAdvisorResponsible,
          resent: resentCommerceIds.has(row.id),
          updatedAtKey: row.updatedAtKey,
        }))}
        historyRows={managedCommerces.map((commerce) => ({
          id: commerce.id,
          businessName: commerce.businessName,
          nit: commerce.nit,
          decision: commerce.complianceDecision ?? "PENDING",
          decisionLabel: getComplianceDecisionLabel(commerce.complianceDecision),
          rejectionReason: commerce.rejectionReason,
          managedAt: commerce.complianceReviewedAt ? commerce.complianceReviewedAt.toISOString() : null,
          financialEntity: commerce.financialEntity ?? "ALCANOS",
          auditAdvisorResponsible: getAdvisorResponsibleLabel(commerce.advisorOwner ?? null),
        }))}
        advisorOptions={advisorOptions}
        role={user.role}
        initialTab={initialTab}
        initialHistoryDecision={initialHistoryDecision}
      />
    </div>
  );
}
