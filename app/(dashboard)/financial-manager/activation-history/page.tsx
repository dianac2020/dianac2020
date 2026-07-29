import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { ActivationHistoryBoard } from "@/components/contracts/activation-history-board";
import { COMMERCE_STAGE_COMPLETED } from "@/lib/commerce-flow";
import { isStandardAdvisor } from "@/lib/role-access";

export default async function ActivationHistoryPage() {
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

  const activatedCommerces = await prisma.commerce.findMany({
    where: {
      onboardingStep: COMMERCE_STAGE_COMPLETED,
      status: "ACTIVE",
      activatedAt: {
        not: null,
      },
      contractUrl: {
        not: null,
      },
    },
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
      />
    </div>
  );
}
