import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { SupervisorControlBoard } from "@/components/admin/supervisor-control-board";
import {
  AVANTI_STATUS_APPROVED,
  AVANTI_STATUS_PENDING,
  AVANTI_STATUS_REJECTED,
  COMPLIANCE_DECISION_APPROVED,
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

function getStatusLabel(status: string) {
  switch (status) {
    case AVANTI_STATUS_APPROVED:
      return "Aprobado";
    case AVANTI_STATUS_REJECTED:
      return "Rechazado";
    default:
      return "Pendiente";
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

  const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
  const currentMonth = new Date();
  const currentMonthStart = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
  const fortyEightHoursAgo = Date.now() - 48 * 60 * 60 * 1000;

  const rows = visits.map((visit) => {
    const validationStatus = visit.avantiStatus;

    const defaultObservation =
      validationStatus === AVANTI_STATUS_REJECTED
        ? "Se requiere subsanar soportes antes de cerrar la validación."
        : validationStatus === AVANTI_STATUS_APPROVED
          ? "Expediente validado técnicamente sin hallazgos pendientes."
          : "Validación en curso dentro del flujo operativo del supervisor.";

    const rawNotes = visit.avantiNotes?.trim() ?? "";
    const isDemoOrInvalidNote =
      rawNotes.length === 0 ||
      rawNotes.toLowerCase().includes("bootstrap") ||
      rawNotes.toLowerCase().includes("demo commerce") ||
      rawNotes.toLowerCase().includes("demo");

    const sanitizedObservation = isDemoOrInvalidNote ? defaultObservation : rawNotes;

    return {
      id: visit.id,
      businessName: visit.businessName,
      nit: visit.nit,
      validationStatus:
        validationStatus === AVANTI_STATUS_APPROVED
          ? ("APROBADO" as const)
          : validationStatus === AVANTI_STATUS_REJECTED
            ? ("RECHAZADO" as const)
            : ("PENDIENTE" as const),
      validationStatusLabel: getStatusLabel(validationStatus),
      validationStatusClassName: getStatusClassName(validationStatus),
      supervisorResponsible: "Supervisor de Contrato",
      updatedAtLabel: dateFormatter.format(visit.updatedAt),
      updatedAtKey: visit.updatedAt.toISOString(),
      observation: sanitizedObservation,
      legalRep: visit.legalRep,
      businessLine: visit.businessLine,
      verifiedLocal: visit.avantiVerifiedLocal,
      verifiedRep: visit.avantiVerifiedRep,
      verifiedExperience: visit.avantiVerifiedExperience,
      notes: visit.avantiNotes,
      updatedAt: visit.updatedAt,
    };
  });

  const pendingCount = rows.filter((row) => row.validationStatus === "PENDIENTE").length;
  const approvedCount = rows.filter((row) => row.validationStatus === "APROBADO").length;
  const rejectedCount = rows.filter((row) => row.validationStatus === "RECHAZADO").length;
  const overdueCount = rows.filter(
    (row) => row.validationStatus === "PENDIENTE" && row.updatedAt.getTime() <= fortyEightHoursAgo,
  ).length;
  const approvedThisMonthCount = rows.filter(
    (row) => row.validationStatus === "APROBADO" && row.updatedAt >= currentMonthStart,
  ).length;
  const rejectionRate = rows.length === 0 ? 0 : (rejectedCount / rows.length) * 100;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Control Supervisor del Contrato</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Analice el historial de gestión, rendimiento y cumplimiento de las validaciones del rol supervisor.
        </p>
      </div>
      <SupervisorControlBoard
        rows={rows}
        pendingCount={pendingCount}
        overdueCount={overdueCount}
        approvedCount={approvedCount}
        approvedThisMonthCount={approvedThisMonthCount}
        rejectedCount={rejectedCount}
        rejectionRate={rejectionRate}
      />
    </div>
  );
}
