import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { AvantiVisitDetailDialog } from "@/components/admin/avanti-visit-detail-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AVANTI_STATUS_APPROVED,
  AVANTI_STATUS_PENDING,
  AVANTI_STATUS_REJECTED,
  COMPLIANCE_DECISION_APPROVED,
  getAvantiStatusLabel,
} from "@/lib/commerce-flow";

function getStatusClassName(status: string) {
  switch (status) {
    case AVANTI_STATUS_APPROVED:
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case AVANTI_STATUS_REJECTED:
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-amber-200 bg-amber-50 text-amber-700";
  }
}

export default async function AdminAvantiPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    redirect("/overview");
  }

  const visits = await prisma.commerce.findMany({
    where: {
      complianceDecision: COMPLIANCE_DECISION_APPROVED,
    },
    select: {
      id: true,
      businessName: true,
      nit: true,
      legalRep: true,
      businessLine: true,
      avantiStatus: true,
      avantiVerifiedLocal: true,
      avantiVerifiedRep: true,
      avantiVerifiedExperience: true,
      avantiNotes: true,
      updatedAt: true,
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  const pendingCount = visits.filter((visit) => visit.avantiStatus === AVANTI_STATUS_PENDING).length;
  const approvedCount = visits.filter((visit) => visit.avantiStatus === AVANTI_STATUS_APPROVED).length;
  const rejectedCount = visits.filter((visit) => visit.avantiStatus === AVANTI_STATUS_REJECTED).length;

  const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Control Supervisor del Contrato</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Audite el estado de las validaciones realizadas por el supervisor y revise sus observaciones.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pendientes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">{pendingCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Aprobadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">{approvedCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Rechazadas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-rose-600">{rejectedCount}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estado de validaciones del supervisor</CardTitle>
        </CardHeader>
        <CardContent>
          {visits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aun no hay comercios enviados a la etapa de validacion del supervisor de contrato.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {visits.map((visit) => (
                  <div key={visit.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground">{visit.businessName}</div>
                        <div className="mt-1 text-sm text-muted-foreground">{visit.nit}</div>
                      </div>
                      <Badge variant="outline" className={getStatusClassName(visit.avantiStatus)}>
                        {getAvantiStatusLabel(visit.avantiStatus)}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <div className="text-xs text-muted-foreground">
                        Actualizado: {dateFormatter.format(visit.updatedAt)}
                      </div>
                      <AvantiVisitDetailDialog
                        businessName={visit.businessName}
                        nit={visit.nit}
                        avantiStatus={visit.avantiStatus}
                        legalRep={visit.legalRep}
                        businessLine={visit.businessLine}
                        updatedAtLabel={dateFormatter.format(visit.updatedAt)}
                        verifiedLocal={visit.avantiVerifiedLocal}
                        verifiedRep={visit.avantiVerifiedRep}
                        verifiedExperience={visit.avantiVerifiedExperience}
                        notes={visit.avantiNotes}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[860px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Comercio</TableHead>
                      <TableHead>NIT</TableHead>
                      <TableHead>Estado de validación</TableHead>
                      <TableHead>Última actualización</TableHead>
                      <TableHead>Detalle</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visits.map((visit) => (
                      <TableRow key={visit.id}>
                        <TableCell className="font-medium">{visit.businessName}</TableCell>
                        <TableCell>{visit.nit}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getStatusClassName(visit.avantiStatus)}>
                            {getAvantiStatusLabel(visit.avantiStatus)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {dateFormatter.format(visit.updatedAt)}
                        </TableCell>
                        <TableCell>
                          <AvantiVisitDetailDialog
                            businessName={visit.businessName}
                            nit={visit.nit}
                            avantiStatus={visit.avantiStatus}
                            legalRep={visit.legalRep}
                            businessLine={visit.businessLine}
                            updatedAtLabel={dateFormatter.format(visit.updatedAt)}
                            verifiedLocal={visit.avantiVerifiedLocal}
                            verifiedRep={visit.avantiVerifiedRep}
                            verifiedExperience={visit.avantiVerifiedExperience}
                            notes={visit.avantiNotes}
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
