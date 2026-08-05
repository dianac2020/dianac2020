'use client'

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, FileText, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { complianceApproveCommerce, rejectCommerce, updateCommerceAdvisorOwner } from "@/app/actions";
import {
  COMMERCE_STAGE_LEGAL_VALIDATION,
  COMPLIANCE_REJECTION_SUBSANABLE,
  COMPLIANCE_REJECTION_TERMINAL,
  getCommerceDocumentUrl,
  getCommerceRequiredDocuments,
} from "@/lib/commerce-flow";
import { getFinancialEntityLabel } from "@/lib/financial-entities";
import { isAdvisorRole } from "@/lib/role-access";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import type { AdvisorFilterOption } from "@/lib/advisors";

type DecisionMode = "approve" | "reject" | null;

export function ApprovalActions({
  commerceId,
  advisorOwnerId,
  advisorOptions,
  businessName,
  nit,
  legalRep,
  legalRepEmail,
  businessLine,
  financialEntity,
  redescuentoLabel,
  attachments,
  rejectionReason,
  advisorCorrectionNote,
  onboardingStep,
  role,
}: {
  commerceId: string;
  advisorOwnerId: string | null;
  advisorOptions: AdvisorFilterOption[];
  businessName: string;
  nit: string;
  legalRep: string;
  legalRepEmail?: string | null;
  businessLine: string;
  financialEntity: string;
  redescuentoLabel: string;
  attachments: Array<{ type: string; accessUrl: string }>;
  rejectionReason?: string | null;
  advisorCorrectionNote?: string | null;
  onboardingStep: string;
  role: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignAdvisorId, setAssignAdvisorId] = useState(advisorOwnerId ?? "");
  const [assignPending, startAssignTransition] = useTransition();
  const [decisionMode, setDecisionMode] = useState<DecisionMode>(null);
  const [decisionObservation, setDecisionObservation] = useState("");
  const [rejectionType, setRejectionType] = useState(COMPLIANCE_REJECTION_SUBSANABLE);
  const [signedDocumentFile, setSignedDocumentFile] = useState<File | null>(null);
  const [loadingAction, setLoadingAction] = useState<"approve" | "reject" | null>(null);

  const isAdmin = role === "ADMIN";
  const isCompliance = role === "OFICIAL_CUMPLIMIENTO";
  const canComplianceApprove = isCompliance && onboardingStep === COMMERCE_STAGE_LEGAL_VALIDATION;
  const canApprove = canComplianceApprove;
  const canReject = isCompliance;

  useEffect(() => {
    setAssignAdvisorId(advisorOwnerId ?? "");
  }, [advisorOwnerId]);

  const requiredDocuments = useMemo(
    () =>
      getCommerceRequiredDocuments().map((document) => ({
        ...document,
        accessUrl: getCommerceDocumentUrl(
          attachments.map((attachment) => ({ type: attachment.type, url: attachment.accessUrl })),
          document.key,
        ),
      })),
    [attachments],
  );
  const hasCompleteRequiredDocuments = requiredDocuments.every((document) => Boolean(document.accessUrl));
  const hasValidObservation = decisionObservation.trim().length >= 10;
  const canSubmitDecision = Boolean(signedDocumentFile) && hasValidObservation;

  if (isAdvisorRole(role) || role === "ALIADO_AVANTI") {
    return null;
  }

  function resetDecisionState() {
    setDecisionMode(null);
    setDecisionObservation("");
    setRejectionType(COMPLIANCE_REJECTION_SUBSANABLE);
    setSignedDocumentFile(null);
    setLoadingAction(null);
  }

  function resetAssignState() {
    setAssignAdvisorId(advisorOwnerId ?? "");
  }

  function handleAssignAdvisor() {
    if (!assignAdvisorId.trim()) {
      toast.error("Seleccione un asesor responsable para continuar");
      return;
    }

    startAssignTransition(async () => {
      const result = await updateCommerceAdvisorOwner({
        commerceId,
        advisorOwnerId: assignAdvisorId,
      });
      if (!result.success) {
        toast.error(result.error || "No se pudo asignar el asesor responsable");
        return;
      }

      toast.success("Asesor responsable actualizado correctamente");
      setAssignOpen(false);
      router.refresh();
    });
  }

  async function uploadSignedDocument(target: "approve" | "reject") {
    if (!signedDocumentFile) {
      throw new Error("Debe adjuntar el comunicado firmado antes de continuar");
    }

    const upload = await uploadFileToS3(
      signedDocumentFile,
      `commerces/${commerceId}/compliance/${target}`,
    );

    return upload.url;
  }

  async function handleApprove() {
    if (!canApprove) {
      return;
    }

    if (!hasCompleteRequiredDocuments) {
      toast.error("Debe validar todos los documentos obligatorios antes de aprobar");
      return;
    }

    if (!canSubmitDecision) {
      toast.error("Debe cargar el comunicado firmado y registrar una observación clara");
      return;
    }

    setLoadingAction("approve");
    try {
      const signedDocumentUrl = await uploadSignedDocument("approve");
      const result = await complianceApproveCommerce({
        commerceId,
        signedDocumentUrl,
        observation: decisionObservation,
      });
      if (!result.success) {
        throw new Error(result.error || "No se pudo aprobar el comercio");
      }

      toast.success("Comercio aprobado y enviado a Validación Supervisor del Contrato");
      setOpen(false);
      resetDecisionState();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo aprobar el comercio");
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleReject() {
    if (!canReject) {
      return;
    }

    if (!canSubmitDecision) {
      toast.error("Debe cargar el comunicado firmado y registrar el motivo detallado");
      return;
    }

    setLoadingAction("reject");
    try {
      const signedDocumentUrl = await uploadSignedDocument("reject");
      const result = await rejectCommerce({
        commerceId,
        rejectionReason: decisionObservation,
        rejectionType,
        signedDocumentUrl,
      });
      if (!result.success) {
        throw new Error(result.error || "No se pudo rechazar el comercio");
      }

      toast.success(
        rejectionType === COMPLIANCE_REJECTION_SUBSANABLE
          ? "Comercio devuelto para subsanación documental"
          : "Comercio rechazado de forma definitiva",
      );
      setOpen(false);
      resetDecisionState();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo rechazar el comercio");
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
      {isAdmin ? (
        <Dialog
          open={assignOpen}
          onOpenChange={(nextOpen) => {
            setAssignOpen(nextOpen);
            if (!nextOpen) {
              resetAssignState();
            }
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="w-full gap-2 sm:w-auto">
              Asignar/Cambiar Asesor
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader className="space-y-2">
              <DialogTitle>Asignar/Cambiar Asesor Responsable</DialogTitle>
              <DialogDescription>
                Defina el asesor responsable para garantizar notificaciones y trazabilidad del expediente.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-2">
              <div className="rounded-xl border border-border bg-muted/20 p-4">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</div>
                <div className="mt-1 text-sm font-semibold text-foreground">{businessName}</div>
                <div className="mt-1 text-xs text-muted-foreground">{nit}</div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor={`assign-advisor-${commerceId}`}>Asesor responsable</Label>
                <Select value={assignAdvisorId} onValueChange={setAssignAdvisorId}>
                  <SelectTrigger id={`assign-advisor-${commerceId}`} className="w-full">
                    <SelectValue placeholder="Seleccione un asesor" />
                  </SelectTrigger>
                  <SelectContent>
                    {advisorOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAssignOpen(false)} disabled={assignPending}>
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleAssignAdvisor}
                disabled={assignPending || !assignAdvisorId.trim()}
              >
                {assignPending ? "Guardando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) {
            resetDecisionState();
          }
        }}
      >
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="w-full gap-2 sm:w-auto">
            <Eye className="h-4 w-4" />
            Auditar Flujo
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader className="space-y-2">
            <DialogTitle>Detalle de Auditoría del Expediente</DialogTitle>
            <DialogDescription>
              Revise la trazabilidad documental del expediente y, si corresponde a su rol, emita el concepto de cumplimiento.
            </DialogDescription>
          </DialogHeader>

        <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{businessName}</p>
            <p className="text-xs text-muted-foreground">{nit}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Representante legal</p>
            <p className="mt-1 text-sm text-foreground">{legalRep}</p>
            <p className="text-xs text-muted-foreground">{legalRepEmail?.trim() || "Correo no registrado"}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Actividad económica</p>
            <p className="mt-1 text-sm text-foreground">{businessLine}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Redescuento</p>
            <p className="mt-1 text-sm text-foreground">{redescuentoLabel}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Entidad Financiera</p>
            <p className="mt-1 text-sm text-foreground">{getFinancialEntityLabel(financialEntity)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-sky-800">Anotación del Asesor</div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-sky-950/90">
            {advisorCorrectionNote?.trim()
              ? advisorCorrectionNote
              : "El asesor no registró una anotación adicional para este reenvío."}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Documentos obligatorios</h3>
              <p className="text-xs text-muted-foreground">
                Deben estar visibles para emitir el concepto jurídico.
              </p>
            </div>
            <Badge variant="outline">
              {requiredDocuments.filter((document) => document.accessUrl).length}/{requiredDocuments.length} listos
            </Badge>
          </div>

          <div className="mt-4 grid gap-3">
            {requiredDocuments.map((document) => (
              <div
                key={document.key}
                className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{document.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {document.accessUrl ? "Documento cargado y listo para revisión." : "Documento no disponible en este expediente."}
                    </p>
                  </div>
                </div>
                {document.accessUrl ? (
                  <a
                    href={document.accessUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center justify-center rounded-md border px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                  >
                    Abrir documento
                  </a>
                ) : (
                  <Badge variant="outline" className="w-fit text-rose-700 border-rose-200 bg-rose-50">
                    Faltante
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </div>

        {rejectionReason && (
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <XCircle className="h-4 w-4 text-rose-600" />
              Última observación registrada
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{rejectionReason}</p>
          </div>
        )}

        {isAdmin && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Vista de solo lectura para Administrator
          </div>
        )}

        {isCompliance && decisionMode && (
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                {decisionMode === "approve" ? "Confirmar aprobación jurídica" : "Registrar rechazo jurídico"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {decisionMode === "approve"
                  ? "Adjunte el comunicado firmado y registre la observación final antes de enviar el expediente a la siguiente etapa."
                  : "Adjunte el comunicado firmado, defina el tipo de rechazo y detalle las observaciones para el asesor comercial."}
              </p>
            </div>

            <div className="mt-4 grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor={`compliance-signed-document-${commerceId}`}>Comunicado firmado</Label>
                <Input
                  id={`compliance-signed-document-${commerceId}`}
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(event) => setSignedDocumentFile(event.target.files?.[0] ?? null)}
                  disabled={loadingAction !== null}
                />
                <p className="text-xs text-muted-foreground">
                  {signedDocumentFile
                    ? `Archivo listo: ${signedDocumentFile.name}`
                    : "Debe seleccionar un archivo antes de confirmar la decisión."}
                </p>
              </div>

              {decisionMode === "reject" && (
                <div className="grid gap-2">
                  <Label htmlFor={`rejection-type-${commerceId}`}>Tipo de rechazo</Label>
                  <Select
                    value={rejectionType}
                    onValueChange={setRejectionType}
                    disabled={loadingAction !== null}
                  >
                    <SelectTrigger id={`rejection-type-${commerceId}`}>
                      <SelectValue placeholder="Seleccione el tipo de rechazo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={COMPLIANCE_REJECTION_SUBSANABLE}>Subsanable</SelectItem>
                      <SelectItem value={COMPLIANCE_REJECTION_TERMINAL}>No subsanable / terminal</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {rejectionType === COMPLIANCE_REJECTION_SUBSANABLE
                      ? "El asesor podrá corregir los soportes y devolver el expediente a la bandeja de cumplimiento."
                      : "El expediente quedará cerrado y no podrá volver al flujo operativo desde esta decisión."}
                  </p>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor={`compliance-observation-${commerceId}`}>
                  {decisionMode === "approve" ? "Observación final" : "Observación / motivo"}
                </Label>
                <Textarea
                  id={`compliance-observation-${commerceId}`}
                  value={decisionObservation}
                  onChange={(event) => setDecisionObservation(event.target.value)}
                  placeholder={
                    decisionMode === "approve"
                      ? "Registre el concepto final emitido por cumplimiento para dejar trazabilidad del expediente."
                      : "Explique con claridad el motivo del rechazo y las acciones esperadas por parte del asesor."
                  }
                  className="min-h-28"
                  disabled={loadingAction !== null}
                />
                <p className="text-xs text-muted-foreground">
                  La observación es obligatoria y debe tener al menos 10 caracteres.
                </p>
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="text-xs text-muted-foreground">
            {isAdmin
              ? "Puede revisar el expediente y la documentación, pero no emitir decisiones desde esta vista."
              : decisionMode === "reject" && rejectionType === COMPLIANCE_REJECTION_SUBSANABLE
                ? "El rechazo subsanable devuelve el caso al asesor para corregir documentos y reenviar el expediente."
                : decisionMode === "reject"
                  ? "El rechazo terminal detiene el proceso y no debe avanzar a las siguientes etapas."
                  : !hasCompleteRequiredDocuments
                    ? "Faltan documentos obligatorios. Complete la revisión documental antes de aprobar."
                    : "La aprobación jurídica moverá el expediente a la siguiente etapa configurada del flujo."}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {isCompliance && decisionMode === null && canReject && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setDecisionMode("reject")}
                disabled={loadingAction !== null}
              >
                Rechazar
              </Button>
            )}
            {isCompliance && decisionMode === null && (
              <Button
                type="button"
                onClick={() => setDecisionMode("approve")}
                disabled={loadingAction !== null || !canComplianceApprove || !hasCompleteRequiredDocuments}
                className="gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                Aprobar
              </Button>
            )}
            {isCompliance && decisionMode !== null && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetDecisionState}
                  disabled={loadingAction !== null}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant={decisionMode === "reject" ? "destructive" : "default"}
                  onClick={decisionMode === "approve" ? handleApprove : handleReject}
                  disabled={
                    loadingAction !== null ||
                    !canSubmitDecision ||
                    (decisionMode === "approve" && (!canComplianceApprove || !hasCompleteRequiredDocuments))
                  }
                  className="gap-2"
                >
                  {decisionMode === "approve" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {loadingAction === "approve"
                    ? "Aprobando..."
                    : loadingAction === "reject"
                      ? "Guardando rechazo..."
                      : decisionMode === "approve"
                        ? "Confirmar aprobación"
                        : "Confirmar rechazo"}
                </Button>
              </>
            )}
          </div>
        </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
