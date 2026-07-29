import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import {
  AVANTI_STATUS_PENDING,
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMPLIANCE_DECISION_APPROVED,
} from "@/lib/commerce-flow";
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
      complianceDecision: COMPLIANCE_DECISION_APPROVED,
      avantiStatus: AVANTI_STATUS_PENDING,
    },
    select: {
      id: true,
      businessName: true,
      nit: true,
      legalRep: true,
      legalRepEmail: true,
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
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Validación Supervisor</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Gestione la validación en sitio y defina si el comercio queda listo para contrato.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comercios pendientes por validación</CardTitle>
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
