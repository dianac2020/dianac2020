import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { TrackingAuditTable } from "@/app/(dashboard)/tracking/tracking-audit-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getCommerceStageBadgeClassName,
  getCommerceStageLabel,
  getCommerceStatusLabel,
  getCommerceTrackingObservation,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { redirect } from "next/navigation";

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
    observation: getCommerceTrackingObservation(commerce.status, commerce.onboardingStep),
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Seguimiento de Tramites</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Monitorea el avance de tus radicaciones y consulta las observaciones de cumplimiento o jurídica
          cuando un trámite quede bloqueado.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mis Radicaciones en Seguimiento</CardTitle>
        </CardHeader>
        <CardContent>
          <TrackingAuditTable items={items} />
        </CardContent>
      </Card>
    </div>
  );
}
