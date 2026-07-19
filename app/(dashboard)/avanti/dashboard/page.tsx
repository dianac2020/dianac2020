import { redirect } from "next/navigation";
import { History, Info } from "lucide-react";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import {
  AVANTI_STATUS_APPROVED,
  AVANTI_STATUS_PENDING,
  AVANTI_STATUS_REJECTED,
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STATUS_APPROVED,
  COMMERCE_STATUS_REJECTED,
  COMPLIANCE_DECISION_APPROVED,
  getCommerceStatusLabel,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { AvantiFieldValidationBoard } from "@/components/avanti/avanti-field-validation-board";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
      avantiStatus: true,
      avantiNotes: true,
      updatedAt: true,
      status: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 50,
  });

  const historyDateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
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

      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-600">
              <History className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-gray-900">Historial de Aprobaciones</h3>
              <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                {history.length}
              </span>
            </div>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 p-6 text-sm text-gray-500">
            Aún no hay registros gestionados por el supervisor en este entorno.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-200 bg-gray-50 hover:bg-gray-50">
                <TableHead className="px-6 py-4 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                  Comercio / NIT
                </TableHead>
                <TableHead className="px-6 py-4 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                  Estado Final
                </TableHead>
                <TableHead className="px-6 py-4 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                  Fecha de Gestión
                </TableHead>
                <TableHead className="px-6 py-4 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                  Observaciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((item) => {
                const notes = item.avantiNotes?.trim() ? item.avantiNotes : "—";
                const statusLabel = getCommerceStatusLabel(item.status);
                const isApproved = statusLabel === "Listo para Contrato";

                return (
                  <TableRow key={item.id} className="border-b border-gray-100 hover:bg-gray-50/80">
                    <TableCell className="px-6 py-4">
                      <div className="font-semibold text-sm text-gray-900">{item.businessName}</div>
                      <div className="mt-1 text-xs text-gray-500">{item.nit}</div>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
                          isApproved
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4 text-sm text-gray-600">
                      {historyDateFormatter.format(item.updatedAt)}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div className="group relative flex max-w-md items-center gap-2">
                        <span className="block max-w-md truncate text-sm text-gray-600">{notes}</span>
                        {notes !== "—" ? (
                          <>
                            <Info className="h-4 w-4 shrink-0 text-gray-400" />
                            <div className="pointer-events-none absolute left-0 top-full z-20 mt-2 hidden w-80 rounded-lg border border-gray-200 bg-white p-3 text-sm leading-6 text-gray-700 shadow-lg group-hover:block">
                              {notes}
                            </div>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
