import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { ContractsActivationBoard } from "@/components/contracts/contracts-activation-board";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isStandardAdvisor } from "@/lib/role-access";
import {
  AVANTI_STATUS_APPROVED,
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STATUS_APPROVED,
} from "@/lib/commerce-flow";

export default async function ContractsPage() {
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

  const commerces = await prisma.commerce.findMany({
    where: {
      onboardingStep: COMMERCE_STAGE_MANAGER_APPROVED,
      status: {
        in: [COMMERCE_INITIAL_STATUS, COMMERCE_STATUS_APPROVED],
      },
      avantiStatus: AVANTI_STATUS_APPROVED,
    },
    select: {
      id: true,
      businessName: true,
      nit: true,
      legalRep: true,
      legalRepresentative: true,
      legalRepEmail: true,
      businessLine: true,
      financialEntity: true,
      redescuentoPct: true,
      complianceReviewedAt: true,
      avantiNotes: true,
      contractUrl: true,
      contractSignatureStatus: true,
      contractSignatureLinkToken: true,
      contractSignatureEmailSentAt: true,
      contractSignedAt: true,
      contractSignedIp: true,
      contractTermsAcceptedAt: true,
      contractSignedFileName: true,
      user: {
        select: {
          email: true,
        },
      },
    },
    orderBy: {
      updatedAt: "asc",
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Contratos y Activación</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Gestione la formalización del comercio y complete su activación operativa.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bandeja MF - Operaciones</CardTitle>
        </CardHeader>
        <CardContent>
          <ContractsActivationBoard
            commerces={commerces.map(({ user, ...commerce }) => ({
              ...commerce,
              legalRep: commerce.legalRepresentative?.trim() || commerce.legalRep,
              redescuentoPct: commerce.redescuentoPct.toString(),
              complianceReviewedAt: commerce.complianceReviewedAt?.toISOString() ?? null,
              avantiNotes: commerce.avantiNotes ?? null,
              contractUrl: commerce.contractUrl ?? null,
              contractSignatureStatus: commerce.contractSignatureStatus,
              contractSignatureLinkToken: commerce.contractSignatureLinkToken ?? null,
              contractSignatureEmailSentAt: commerce.contractSignatureEmailSentAt?.toISOString() ?? null,
              contractSignedAt: commerce.contractSignedAt?.toISOString() ?? null,
              contractSignedIp: commerce.contractSignedIp ?? null,
              contractTermsAcceptedAt: commerce.contractTermsAcceptedAt?.toISOString() ?? null,
              contractSignedFileName: commerce.contractSignedFileName ?? null,
              commerceEmail: user?.email ?? null,
              financialEntity: commerce.financialEntity,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
