import prisma from "@/lib/prisma";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CommerceOnboardingDialog } from "@/components/commerces/commerce-onboarding-dialog";
import { AdvisorCommerceOnboardingDialog } from "@/components/commerces/advisor-commerce-onboarding-dialog";
import { AdvisorCommerceCorrectionDialog } from "@/components/commerces/advisor-commerce-correction-dialog";
import { CommerceAdminActions } from "@/components/commerces/commerce-admin-actions";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import {
  COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED,
  COMMERCE_STATUS_CHANGES_REQUIRED,
  getCommerceStageBadgeClassName,
  formatRedescuentoPercent,
  getCommerceStageLabel,
  getCommerceStatusLabel,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";

export default async function CommercesPage({
  searchParams,
}: {
  searchParams?: { status?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "OFICIAL_CUMPLIMIENTO") redirect("/overview");
  if (user.role === "GESTOR_FINANCIERO") redirect("/contracts");
  if (user.role === "ALIADO_AVANTI") redirect("/avanti/dashboard");

  const rawStatus = searchParams?.status?.toUpperCase();
  const statusFilter =
    rawStatus === "APPROVED" || rawStatus === "PENDING" || rawStatus === "REJECTED" || rawStatus === "ACTIVE"
      ? (rawStatus as "APPROVED" | "PENDING" | "REJECTED" | "ACTIVE")
      : null;

  const commerceScopeFilter = isAdvisorRole(user.role)
    ? {
        advisorOwnerId: user.id,
      }
    : undefined;

  const commerces = await prisma.commerce.findMany({
    where: {
      ...(commerceScopeFilter ?? {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      attachments: true,
      user: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const commercesWithAccessUrls = commerces.map((commerce) => ({
    ...commerce,
    attachments: commerce.attachments.map((attachment) => ({
      ...attachment,
      url: `/api/commerce-attachments/${attachment.id}`,
    })),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-bold tracking-tight text-foreground">
              {isAdvisorRole(user.role) ? "Comercios" : "Comercios"}
            </h2>
            {statusFilter && (
              <Badge variant="secondary">
                {statusFilter === "APPROVED"
                  ? "Aprobados"
                  : statusFilter === "REJECTED"
                    ? "Rechazados"
                    : statusFilter === "ACTIVE"
                      ? "Activos"
                      : "Pendientes"}
              </Badge>
            )}
          </div>
          {isAdvisorRole(user.role) ? (
            <p className="text-sm text-muted-foreground">
              Gestiona la radicación de tus comercios y consulta el historial básico de los expedientes creados.
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          {statusFilter && (
            <Link href="/commerces" className="text-sm font-medium text-primary hover:underline">
              Ver todos
            </Link>
          )}
          {isAdvisorRole(user.role) && (
            <AdvisorCommerceOnboardingDialog
              currentUserId={user.id}
              currentAdvisorCode={user.codigoAsesor ?? null}
            />
          )}
          {(user.role === "ADMIN" || user.role === "OPERADOR") && <CommerceOnboardingDialog />}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {isAdvisorRole(user.role)
              ? "Historial de Mis Comercios Radicados"
              : "Listado"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {commerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              {isAdvisorRole(user.role)
                ? "Aún no has radicado comercios. Usa el botón Registrar Nuevo Comercio para iniciar tu primer expediente."
                : "Aún no hay comercios disponibles con los filtros actuales."}
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {commercesWithAccessUrls.map((c) => (
                  <div key={c.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="grid gap-3">
                      <div className="grid gap-1">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">NIT</span>
                        <span className="font-mono text-sm text-foreground">{c.nit}</span>
                      </div>
                      <div className="grid gap-1">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</span>
                        <span className="font-semibold text-foreground">{c.businessName}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge
                          variant="outline"
                          className={
                            c.status === "APPROVED" || c.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : c.status === COMMERCE_STATUS_CHANGES_REQUIRED
                                ? "bg-sky-50 text-sky-800 border-sky-200"
                              : c.status === "REJECTED"
                                ? "bg-rose-50 text-rose-800 border-rose-200"
                                : "bg-amber-50 text-amber-900 border-amber-200"
                          }
                        >
                          {getCommerceStatusLabel(c.status)}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={getCommerceStageBadgeClassName(c.onboardingStep, c.status)}
                        >
                          {getCommerceStageLabel(c.onboardingStep, c.status)}
                        </Badge>
                        {!isAdvisorRole(user.role) ? (
                          <>
                            <Badge variant="outline" className="text-muted-foreground">
                              Redescuento: {formatRedescuentoPercent(Number(c.redescuentoPct))}
                            </Badge>
                            <Badge variant="outline" className="text-muted-foreground">
                              Docs: {c.attachments.length}
                            </Badge>
                          </>
                        ) : null}
                      </div>
                      {isAdvisorRole(user.role) &&
                      c.status === COMMERCE_STATUS_CHANGES_REQUIRED &&
                      c.onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED ? (
                        <div className="border-t border-border pt-3">
                          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Acciones
                          </div>
                          <AdvisorCommerceCorrectionDialog
                            commerceId={c.id}
                            nit={c.nit}
                            businessName={c.businessName}
                            rejectionReason={c.rejectionReason}
                            attachments={c.attachments.map((attachment) => ({
                              type: attachment.type,
                              url: commerces.find((commerce) => commerce.id === c.id)?.attachments.find((item) => item.id === attachment.id)?.url ?? attachment.url,
                              accessUrl: attachment.url,
                            }))}
                            currentUserId={user.id}
                            currentAdvisorCode={user.codigoAsesor ?? null}
                          />
                        </div>
                      ) : null}
                      {!isAdvisorRole(user.role) ? (
                        <div className="border-t border-border pt-3">
                          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            Acciones
                          </div>
                          <CommerceAdminActions
                            commerceId={c.id}
                            nit={c.nit}
                            businessName={c.businessName}
                            legalRep={c.legalRep}
                            legalRepEmail={c.legalRepEmail}
                            businessLine={c.businessLine}
                            initialRedescuentoPct={Number(c.redescuentoPct)}
                            attachments={c.attachments.map((attachment) => ({
                              id: attachment.id,
                              type: attachment.type,
                              url: attachment.url,
                            }))}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden sm:block overflow-x-auto w-full">
                <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow>
                  <TableHead>NIT</TableHead>
                  <TableHead>Comercio</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Etapa</TableHead>
                  {isAdvisorRole(user.role) && <TableHead>Acciones</TableHead>}
                  {!isAdvisorRole(user.role) && <TableHead>Redescuento</TableHead>}
                  {!isAdvisorRole(user.role) && <TableHead>Docs</TableHead>}
                  {!isAdvisorRole(user.role) && <TableHead className="text-center">Acciones</TableHead>}
                </TableRow>
              </TableHeader>
                <TableBody>
                  {commercesWithAccessUrls.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-sm">{c.nit}</TableCell>
                      <TableCell className="font-medium">{c.businessName}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            c.status === "APPROVED" || c.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : c.status === COMMERCE_STATUS_CHANGES_REQUIRED
                                ? "bg-sky-50 text-sky-800 border-sky-200"
                              : c.status === "REJECTED"
                                ? "bg-rose-50 text-rose-800 border-rose-200"
                                : "bg-amber-50 text-amber-900 border-amber-200"
                          }
                        >
                          {getCommerceStatusLabel(c.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={getCommerceStageBadgeClassName(c.onboardingStep, c.status)}
                        >
                          {getCommerceStageLabel(c.onboardingStep, c.status)}
                        </Badge>
                      </TableCell>
                      {isAdvisorRole(user.role) && (
                        <TableCell>
                          {c.status === COMMERCE_STATUS_CHANGES_REQUIRED &&
                          c.onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED ? (
                            <AdvisorCommerceCorrectionDialog
                              commerceId={c.id}
                              nit={c.nit}
                              businessName={c.businessName}
                              rejectionReason={c.rejectionReason}
                              attachments={c.attachments.map((attachment) => ({
                                type: attachment.type,
                                url: commerces.find((commerce) => commerce.id === c.id)?.attachments.find((item) => item.id === attachment.id)?.url ?? attachment.url,
                                accessUrl: attachment.url,
                              }))}
                              currentUserId={user.id}
                              currentAdvisorCode={user.codigoAsesor ?? null}
                            />
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                      {!isAdvisorRole(user.role) && (
                        <TableCell>{formatRedescuentoPercent(Number(c.redescuentoPct))}</TableCell>
                      )}
                      {!isAdvisorRole(user.role) && <TableCell>{c.attachments.length}</TableCell>}
                      {!isAdvisorRole(user.role) && (
                        <TableCell>
                          <div className="flex justify-center">
                            <CommerceAdminActions
                              commerceId={c.id}
                              nit={c.nit}
                              businessName={c.businessName}
                              legalRep={c.legalRep}
                              legalRepEmail={c.legalRepEmail}
                              businessLine={c.businessLine}
                              initialRedescuentoPct={Number(c.redescuentoPct)}
                              attachments={c.attachments.map((attachment) => ({
                                id: attachment.id,
                                type: attachment.type,
                                url: attachment.url,
                              }))}
                            />
                          </div>
                        </TableCell>
                      )}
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
