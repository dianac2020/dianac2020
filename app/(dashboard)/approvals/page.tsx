import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { ApprovalActions } from "@/components/approvals/approval-actions";
import { AdvisorTrackingTable } from "@/components/approvals/advisor-tracking-table";
import {
  buildAdvisorCommerceScopePrefix,
  getCommerceStageLabel,
  getCommerceStatusLabel,
  getCommerceTrackingObservation,
} from "@/lib/commerce-flow";

export default async function ApprovalsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI"].includes(user.role)) {
    redirect("/overview");
  }

  if (user.role === "GESTOR_VANTI") {
    const advisorScopePrefix = buildAdvisorCommerceScopePrefix(user.id);
    const commerces = await prisma.commerce.findMany({
      where: {
        attachments: {
          some: {
            url: {
              contains: advisorScopePrefix,
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      include: {
        attachments: true,
      },
    });

    const trackingItems = commerces.map((commerce) => ({
      id: commerce.id,
      nit: commerce.nit,
      businessName: commerce.businessName,
      statusLabel: getCommerceStatusLabel(commerce.status),
      stageLabel: getCommerceStageLabel(commerce.onboardingStep, commerce.status),
      observation: getCommerceTrackingObservation(commerce.status, commerce.onboardingStep),
    }));

    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Seguimiento de Trámites</h2>
        <Card>
          <CardHeader>
            <CardTitle>Mis Radicaciones en Seguimiento</CardTitle>
          </CardHeader>
          <CardContent>
            <AdvisorTrackingTable items={trackingItems} />
          </CardContent>
        </Card>
      </div>
    );
  }

  const commerces = await prisma.commerce.findMany({
    where: {
      status: "PENDING",
      onboardingStep: { in: ["DOCS_UPLOADED", "COMPLIANCE_APPROVED"] },
    },
    include: {
      attachments: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Aprobaciones</h2>
      <Card>
        <CardHeader>
          <CardTitle>Pendientes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="sm:hidden space-y-3">
            {commerces.map((c) => (
              <div key={c.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{c.businessName}</div>
                    <div className="mt-1 text-sm text-muted-foreground font-mono truncate">{c.nit}</div>
                  </div>
                  <Badge variant="outline" className="text-muted-foreground shrink-0">
                    Docs: {c.attachments.length}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {c.onboardingStep === "DOCS_UPLOADED" ? "Validación Cumplimiento" : "Aprobación Asesor Comercial"}
                  </Badge>
                </div>
                <div className="mt-3">
                  <ApprovalActions commerceId={c.id} onboardingStep={c.onboardingStep} role={user.role} />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto w-full">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Comercio</TableHead>
                  <TableHead>NIT</TableHead>
                  <TableHead>Etapa</TableHead>
                  <TableHead>Docs</TableHead>
                  <TableHead>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commerces.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.businessName}</TableCell>
                    <TableCell className="font-mono text-sm">{c.nit}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {c.onboardingStep === "DOCS_UPLOADED" ? "Validación Cumplimiento" : "Aprobación Asesor Comercial"}
                      </Badge>
                    </TableCell>
                    <TableCell>{c.attachments.length}</TableCell>
                    <TableCell>
                      <ApprovalActions commerceId={c.id} onboardingStep={c.onboardingStep} role={user.role} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
