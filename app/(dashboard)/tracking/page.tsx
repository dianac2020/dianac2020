import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { TrackingAuditTable } from "@/app/(dashboard)/tracking/tracking-audit-table";
import { TrackingAuditTabs } from "@/app/(dashboard)/tracking/tracking-audit-tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AVANTI_STATUS_REJECTED,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STATUS_REJECTED,
  getCommerceStageBadgeClassName,
  getCommerceStageLabel,
  getCommerceStatusLabel,
  getCommerceTrackingObservation,
} from "@/lib/commerce-flow";
import { isAdvisorLeader, isAdvisorRole } from "@/lib/role-access";
import { redirect } from "next/navigation";

function resolveTrackingObservation(input: {
  status: string;
  onboardingStep: string;
  avantiStatus: string;
  avantiNotes: string | null;
  rejectionReason: string | null;
}) {
  const supervisorObservation = input.avantiNotes?.trim();
  const complianceObservation = input.rejectionReason?.trim();
  const wasRejectedBySupervisor =
    input.status === COMMERCE_STATUS_REJECTED &&
    input.avantiStatus === AVANTI_STATUS_REJECTED &&
    (
      input.onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION ||
      input.onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED
    );

  if (wasRejectedBySupervisor) {
    return supervisorObservation || "Rechazado por el supervisor. Sin observaciones adicionales.";
  }

  if (complianceObservation) {
    return complianceObservation;
  }

  return getCommerceTrackingObservation(input.status, input.onboardingStep);
}

export default async function TrackingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (!isAdvisorRole(user.role)) {
    if (user.role === "GESTOR_FINANCIERO") {
      redirect("/contracts");
    }

    if (user.role === "ALIADO_AVANTI") {
      redirect("/avanti/dashboard");
    }

    redirect("/overview");
  }

  const isLeader = isAdvisorLeader(user);

  const trackedCommerces = await prisma.commerce.findMany({
    where: {
      advisorOwnerId: user.id,
    },
    select: {
      id: true,
      nit: true,
      businessName: true,
      status: true,
      onboardingStep: true,
      rejectionReason: true,
      avantiNotes: true,
      avantiStatus: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const items = trackedCommerces.map((commerce) => ({
    id: commerce.id,
    nit: commerce.nit,
    businessName: commerce.businessName,
    status: commerce.status,
    statusLabel: getCommerceStatusLabel(commerce.status),
    stageLabel: getCommerceStageLabel(commerce.onboardingStep, commerce.status),
    stageBadgeClassName: getCommerceStageBadgeClassName(commerce.onboardingStep, commerce.status),
    observation: resolveTrackingObservation({
      status: commerce.status,
      onboardingStep: commerce.onboardingStep,
      avantiStatus: commerce.avantiStatus,
      avantiNotes: commerce.avantiNotes,
      rejectionReason: commerce.rejectionReason,
    }),
  }));

  const teamItems = isLeader
    ? (
        await prisma.commerce.findMany({
          where: {
            AND: [
              {
                advisorOwnerId: {
                  not: null,
                },
              },
              {
                advisorOwnerId: {
                  not: user.id,
                },
              },
            ],
          },
          select: {
            id: true,
            nit: true,
            businessName: true,
            status: true,
            onboardingStep: true,
            rejectionReason: true,
            avantiNotes: true,
            avantiStatus: true,
            advisorOwner: {
              select: {
                name: true,
                codigoAsesor: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        })
      ).map((commerce) => {
        const advisorName = commerce.advisorOwner?.name?.trim() || "Asesor no disponible";
        const advisorCode = commerce.advisorOwner?.codigoAsesor?.trim();
        const advisorLabel = advisorCode ? `${advisorCode} · ${advisorName}` : advisorName;

        return {
          id: commerce.id,
          nit: commerce.nit,
          businessName: commerce.businessName,
          advisorLabel,
          status: commerce.status,
          statusLabel: getCommerceStatusLabel(commerce.status),
          stageLabel: getCommerceStageLabel(commerce.onboardingStep, commerce.status),
          stageBadgeClassName: getCommerceStageBadgeClassName(commerce.onboardingStep, commerce.status),
          observation: resolveTrackingObservation({
            status: commerce.status,
            onboardingStep: commerce.onboardingStep,
            avantiStatus: commerce.avantiStatus,
            avantiNotes: commerce.avantiNotes,
            rejectionReason: commerce.rejectionReason,
          }),
        };
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Seguimiento de Trámites</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Monitorea el avance de tus radicaciones y consulta las observaciones de cumplimiento o jurídica
          cuando un trámite quede bloqueado.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{isLeader ? "Radicaciones en Seguimiento" : "Mis Radicaciones en Seguimiento"}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLeader ? <TrackingAuditTabs myItems={items} teamItems={teamItems} /> : <TrackingAuditTable items={items} />}
        </CardContent>
      </Card>
    </div>
  );
}
