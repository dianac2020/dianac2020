import prisma from "@/lib/prisma";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CommerceOnboardingDialog } from "@/components/commerces/commerce-onboarding-dialog";
import { AdvisorCommerceOnboardingDialog } from "@/components/commerces/advisor-commerce-onboarding-dialog";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import {
  buildAdvisorCommerceScopePrefix,
  getCommerceStageLabel,
  getCommerceStatusLabel,
} from "@/lib/commerce-flow";

export default async function CommercesPage({
  searchParams,
}: {
  searchParams?: { status?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const rawStatus = searchParams?.status?.toUpperCase();
  const statusFilter =
    rawStatus === "APPROVED" || rawStatus === "PENDING" || rawStatus === "REJECTED"
      ? (rawStatus as "APPROVED" | "PENDING" | "REJECTED")
      : null;

  const advisorScopePrefix =
    user.role === "GESTOR_VANTI" ? buildAdvisorCommerceScopePrefix(user.id) : null;
  const commerceScopeFilter = advisorScopePrefix
    ? {
        attachments: {
          some: {
            url: {
              contains: advisorScopePrefix,
            },
          },
        },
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {user.role === "GESTOR_VANTI" ? "Mis Comercios Radicados" : "Comercios"}
          </h2>
          {statusFilter && (
            <Badge variant="secondary">
              {statusFilter === "APPROVED" ? "Aprobados" : statusFilter === "REJECTED" ? "Rechazados" : "Pendientes"}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3">
          {statusFilter && (
            <Link href="/commerces" className="text-sm font-medium text-primary hover:underline">
              Ver todos
            </Link>
          )}
          {user.role === "GESTOR_VANTI" && <AdvisorCommerceOnboardingDialog currentUserId={user.id} />}
          {(user.role === "ADMIN" || user.role === "OPERADOR") && <CommerceOnboardingDialog />}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {user.role === "GESTOR_VANTI"
              ? "Historial de Mis Comercios Radicados"
              : "Listado"}
          </CardTitle>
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
                  <div className="shrink-0">
                    <Badge
                      variant="outline"
                      className={
                        c.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : c.status === "REJECTED"
                            ? "bg-rose-50 text-rose-800 border-rose-200"
                            : "bg-amber-50 text-amber-900 border-amber-200"
                      }
                    >
                      {c.status === "APPROVED" ? "Aprobado" : c.status === "REJECTED" ? "Rechazado" : "Pendiente"}
                    </Badge>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="secondary">{getCommerceStageLabel(c.onboardingStep, c.status)}</Badge>
                  {user.role === "GESTOR_VANTI" ? (
                    <Badge variant="outline" className="text-muted-foreground">
                      Etapa actual del flujo
                    </Badge>
                  ) : (
                    <>
                      <Badge variant="outline" className="text-muted-foreground">
                        Redescuento: {Number(c.redescuentoPct) * 100}%
                      </Badge>
                      <Badge variant="outline" className="text-muted-foreground">
                        Docs: {c.attachments.length}
                      </Badge>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto w-full">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead>NIT</TableHead>
                  <TableHead>Comercio</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Etapa</TableHead>
                  {user.role !== "GESTOR_VANTI" && <TableHead>Redescuento</TableHead>}
                  {user.role !== "GESTOR_VANTI" && <TableHead>Docs</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {commerces.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-sm">{c.nit}</TableCell>
                    <TableCell className="font-medium">{c.businessName}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          c.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : c.status === "REJECTED"
                              ? "bg-rose-50 text-rose-800 border-rose-200"
                              : "bg-amber-50 text-amber-900 border-amber-200"
                        }
                      >
                        {getCommerceStatusLabel(c.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{getCommerceStageLabel(c.onboardingStep, c.status)}</Badge>
                    </TableCell>
                    {user.role !== "GESTOR_VANTI" && <TableCell>{Number(c.redescuentoPct) * 100}%</TableCell>}
                    {user.role !== "GESTOR_VANTI" && <TableCell>{c.attachments.length}</TableCell>}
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
