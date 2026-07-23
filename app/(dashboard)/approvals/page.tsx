import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { ApprovalActions } from "@/components/approvals/approval-actions";
import {
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_LEGAL_VALIDATION,
  formatRedescuentoPercent,
  getCommerceStageLabel,
} from "@/lib/commerce-flow";

export default async function ApprovalsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OFICIAL_CUMPLIMIENTO"].includes(user.role)) {
    redirect("/overview");
  }

  const [commerces, resentCommerces] = await Promise.all([
    prisma.commerce.findMany({
      where: {
        status: COMMERCE_INITIAL_STATUS,
        onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
      },
      include: {
        attachments: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.commerce.findMany({
      where: {
        status: COMMERCE_INITIAL_STATUS,
        onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
        rejectedAt: { not: null },
      },
      select: {
        id: true,
        businessName: true,
        nit: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
  ]);

  const commercesWithAccessUrls = await Promise.all(
    commerces.map(async (commerce) => ({
      ...commerce,
      attachments: await Promise.all(
        commerce.attachments.map(async (attachment) => ({
          ...attachment,
          url: `/api/commerce-attachments/${attachment.id}`,
        })),
      ),
    })),
  );

  const resentCommerceIds = new Set(resentCommerces.map((commerce) => commerce.id));

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">
        {user.role === "OFICIAL_CUMPLIMIENTO" ? "Validación Jurídica" : "Aprobaciones"}
      </h2>

      {user.role === "OFICIAL_CUMPLIMIENTO" && resentCommerces.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardHeader className="pb-3">
            <CardTitle className="text-amber-950">
              {resentCommerces.length === 1
                ? "Se reenvió 1 comercio para nueva revisión jurídica"
                : `Se reenviaron ${resentCommerces.length} comercios para nueva revisión jurídica`}
            </CardTitle>
          </CardHeader>
          {resentCommerces.length > 1 ? (
            <CardContent>
              <p className="text-sm text-amber-950/80">Los expedientes corregidos por el asesor ya regresaron a tu bandeja.</p>
            </CardContent>
          ) : null}
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            {user.role === "OFICIAL_CUMPLIMIENTO"
              ? "Comercios pendientes por concepto jurídico"
              : "Comercios pendientes en validación jurídica"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {commerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              No hay comercios pendientes en Validación Jurídica en este momento.
            </div>
          ) : (
            <>
          <div className="sm:hidden space-y-3">
            {commercesWithAccessUrls.map((c) => (
              <div key={c.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-semibold text-foreground truncate">{c.businessName}</div>
                      {resentCommerceIds.has(c.id) ? (
                        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                          Reenvio
                        </Badge>
                      ) : null}
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground font-mono truncate">{c.nit}</div>
                  </div>
                  <Badge variant="outline" className="text-muted-foreground shrink-0">
                    Docs: {c.attachments.length}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{getCommerceStageLabel(c.onboardingStep, c.status)}</Badge>
                  <Badge variant="outline" className="text-muted-foreground">
                    Redescuento: {formatRedescuentoPercent(Number(c.redescuentoPct))}
                  </Badge>
                </div>
                <div className="mt-3">
                  <ApprovalActions
                    commerceId={c.id}
                    businessName={c.businessName}
                    nit={c.nit}
                    legalRep={c.legalRep}
                    legalRepEmail={c.legalRepEmail}
                    businessLine={c.businessLine}
                    redescuentoLabel={formatRedescuentoPercent(Number(c.redescuentoPct))}
                    attachments={c.attachments.map((attachment) => ({
                      type: attachment.type,
                      accessUrl: attachment.url,
                    }))}
                    rejectionReason={c.rejectionReason}
                    advisorCorrectionNote={c.advisorCorrectionNote}
                    onboardingStep={c.onboardingStep}
                    role={user.role}
                  />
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
                {commercesWithAccessUrls.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{c.businessName}</span>
                        {resentCommerceIds.has(c.id) ? (
                          <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                            Reenvio
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{c.nit}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{getCommerceStageLabel(c.onboardingStep, c.status)}</Badge>
                    </TableCell>
                    <TableCell>{c.attachments.length}</TableCell>
                    <TableCell>
                      <ApprovalActions
                        commerceId={c.id}
                        businessName={c.businessName}
                        nit={c.nit}
                        legalRep={c.legalRep}
                        legalRepEmail={c.legalRepEmail}
                        businessLine={c.businessLine}
                        redescuentoLabel={formatRedescuentoPercent(Number(c.redescuentoPct))}
                        attachments={c.attachments.map((attachment) => ({
                          type: attachment.type,
                          accessUrl: attachment.url,
                        }))}
                        rejectionReason={c.rejectionReason}
                        advisorCorrectionNote={c.advisorCorrectionNote}
                        onboardingStep={c.onboardingStep}
                        role={user.role}
                      />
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
