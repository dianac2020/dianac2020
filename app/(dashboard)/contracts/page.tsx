import { redirect } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { ContractsActivationBoard } from "@/components/contracts/contracts-activation-board";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AVANTI_STATUS_APPROVED,
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_COMPLETED,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STATUS_APPROVED,
} from "@/lib/commerce-flow";

export default async function ContractsPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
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
      activatedAt: true,
      contractUrl: true,
    },
    orderBy: {
      activatedAt: "desc",
    },
  });

  const activatedDateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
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
              redescuentoPct: Number(commerce.redescuentoPct),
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
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historial de Comercios Activados</CardTitle>
        </CardHeader>
        <CardContent>
          {activatedCommerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aún no hay comercios activados en este entorno local.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {activatedCommerces.map((commerce) => (
                  <div key={commerce.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">
                          {commerce.commerceCode || "Pendiente de código"}
                        </div>
                        <div className="mt-1 text-sm text-foreground">{commerce.businessName}</div>
                        <div className="text-xs text-muted-foreground">{commerce.nit}</div>
                      </div>
                      {commerce.contractUrl ? (
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                          <a href={`/api/commerce-contracts/${commerce.id}`} target="_blank" rel="noreferrer">
                            <FileText className="h-4 w-4" />
                            Ver PDF
                          </a>
                        </Button>
                      ) : null}
                    </div>
                    <div className="mt-3 text-sm text-muted-foreground">
                      Activado el{" "}
                      {commerce.activatedAt ? activatedDateFormatter.format(commerce.activatedAt) : "—"}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden sm:block">
                <Table className="min-w-[820px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código de Comercio</TableHead>
                      <TableHead>Nombre del Comercio</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Fecha de Activación</TableHead>
                      <TableHead>Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activatedCommerces.map((commerce) => (
                      <TableRow key={commerce.id}>
                        <TableCell className="font-medium">
                          {commerce.commerceCode || "Pendiente de código"}
                        </TableCell>
                        <TableCell>{commerce.businessName}</TableCell>
                        <TableCell>{commerce.nit}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {commerce.activatedAt ? activatedDateFormatter.format(commerce.activatedAt) : "—"}
                        </TableCell>
                        <TableCell>
                          {commerce.contractUrl ? (
                            <Button asChild variant="outline" size="sm">
                              <a href={`/api/commerce-contracts/${commerce.id}`} target="_blank" rel="noreferrer">
                                <ExternalLink className="h-4 w-4" />
                                Abrir contrato
                              </a>
                            </Button>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
