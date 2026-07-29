import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import {
  AVANTI_STATUS_APPROVED,
  AVANTI_STATUS_REJECTED,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STATUS_APPROVED,
  COMMERCE_STATUS_REJECTED,
  COMPLIANCE_DECISION_APPROVED,
  getCommerceStatusLabel,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AvantiValidationHistoryTable } from "@/components/avanti/avanti-validation-history-table";

export default async function AvantiValidationHistoryPage() {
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

  const history = await prisma.commerce.findMany({
    where: {
      complianceDecision: COMPLIANCE_DECISION_APPROVED,
      avantiStatus: {
        in: [AVANTI_STATUS_APPROVED, AVANTI_STATUS_REJECTED],
      },
      OR: [
        {
          onboardingStep: COMMERCE_STAGE_MANAGER_APPROVED,
          status: COMMERCE_STATUS_APPROVED,
        },
        {
          onboardingStep: COMMERCE_STAGE_FIELD_VALIDATION,
          status: COMMERCE_STATUS_REJECTED,
        },
      ],
    },
    select: {
      id: true,
      businessName: true,
      nit: true,
      avantiNotes: true,
      updatedAt: true,
      status: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 500,
  });

  const historyDateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const historyDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const items = history.map((item) => {
    const notes = item.avantiNotes?.trim() ? item.avantiNotes.trim() : "—";
    const statusLabel = getCommerceStatusLabel(item.status);
    const finalStatus: "APPROVED" | "REJECTED" = statusLabel === "Listo para Contrato" ? "APPROVED" : "REJECTED";
    const finalStatusLabel = finalStatus === "APPROVED" ? "Listo para Contrato" : "Rechazado";

    return {
      id: item.id,
      businessName: item.businessName,
      nit: item.nit,
      finalStatus,
      finalStatusLabel,
      managedAtLabel: historyDateFormatter.format(item.updatedAt),
      managedAtDateKey: historyDateKeyFormatter.format(item.updatedAt),
      notes,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Historial de Validaciones</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Consulte las validaciones gestionadas por el Supervisor del Contrato y exporte reportes operativos.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
        </CardHeader>
        <CardContent>
          <AvantiValidationHistoryTable items={items} />
        </CardContent>
      </Card>
    </div>
  );
}
