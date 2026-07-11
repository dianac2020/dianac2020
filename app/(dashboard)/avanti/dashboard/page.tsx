import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { AVANTI_STATUS_PENDING, COMMERCE_INITIAL_STATUS, COMMERCE_STAGE_FIELD_VALIDATION } from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { AvantiFieldValidationBoard } from "@/components/avanti/avanti-field-validation-board";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AvantiDashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (isAdvisorRole(user.role)) {
    redirect("/commerces");
  }

  if (!["ALIADO_AVANTI", "ADMIN"].includes(user.role)) {
    redirect("/overview");
  }

  const pendingVisits = await prisma.commerce.findMany({
    where: {
      onboardingStep: COMMERCE_STAGE_FIELD_VALIDATION,
      status: COMMERCE_INITIAL_STATUS,
      avantiStatus: AVANTI_STATUS_PENDING,
    },
    select: {
      id: true,
      businessName: true,
      nit: true,
      legalRep: true,
      businessLine: true,
      redescuentoPct: true,
      complianceReviewedAt: true,
    },
    orderBy: {
      updatedAt: "asc",
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Validación en Campo Alcanos</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Gestione la visita en sitio y defina si el comercio avanza al Gestor Financiero.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comercios pendientes por visita</CardTitle>
        </CardHeader>
        <CardContent>
          <AvantiFieldValidationBoard
            commerces={pendingVisits.map((commerce) => ({
              ...commerce,
              redescuentoPct: Number(commerce.redescuentoPct),
              complianceReviewedAt: commerce.complianceReviewedAt?.toISOString() ?? null,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}

