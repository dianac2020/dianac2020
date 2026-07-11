'use client'

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, FileText, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { complianceApproveCommerce, rejectCommerce } from "@/app/actions";
import {
  COMMERCE_STAGE_LEGAL_VALIDATION,
  getCommerceDocumentUrl,
  getCommerceRequiredDocuments,
} from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";

export function ApprovalActions({
  commerceId,
  businessName,
  nit,
  legalRep,
  businessLine,
  redescuentoLabel,
  attachments,
  rejectionReason,
  onboardingStep,
  role,
}: {
  commerceId: string;
  businessName: string;
  nit: string;
  legalRep: string;
  businessLine: string;
  redescuentoLabel: string;
  attachments: Array<{ type: string; url: string }>;
  rejectionReason?: string | null;
  onboardingStep: string;
  role: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [loadingAction, setLoadingAction] = useState<"approve" | "reject" | null>(null);

  const isAdmin = role === "ADMIN";
  const isCompliance = role === "OFICIAL_CUMPLIMIENTO";
  const canComplianceApprove = isCompliance && onboardingStep === COMMERCE_STAGE_LEGAL_VALIDATION;
  const canAdminApprove = isAdmin;
  const canApprove = canAdminApprove || canComplianceApprove;
  const canReject = isAdmin || isCompliance;

  const requiredDocuments = useMemo(
    () =>
      getCommerceRequiredDocuments().map((document) => ({
        ...document,
        url: getCommerceDocumentUrl(attachments, document.key),
      })),
    [attachments],
  );
  const hasCompleteRequiredDocuments = requiredDocuments.every((document) => Boolean(document.url));

  if (isAdvisorRole(role) || role === "ALIADO_AVANTI") {
    return null;
  }

  async function handleApprove() {
    if (!canApprove) {
      return;
    }

    const confirmed = window.confirm("¿Está seguro de aprobar definitivamente este trámite?");
    if (!confirmed) {
      return;
    }

    setLoadingAction("approve");
    try {
      const result = await complianceApproveCommerce(commerceId);
      if (!result.success) {
        throw new Error(result.error || "No se pudo aprobar el comercio");
      }

      toast.success(
        isAdmin
          ? "Trámite aprobado correctamente"
          : "Comercio aprobado y enviado a Validación en Campo",
      );
      setOpen(false);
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

    setLoadingAction("reject");
    try {
      const result = await rejectCommerce(commerceId, rejectReason);
      if (!result.success) {
        throw new Error(result.error || "No se pudo rechazar el comercio");
      }

      toast.success("Comercio rechazado de forma definitiva");
      setOpen(false);
      setRejectDialogOpen(false);
      setRejectReason("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo rechazar el comercio");
    } finally {
      setLoadingAction(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setRejectDialogOpen(false);
          setRejectReason("");
          setLoadingAction(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="w-full gap-2 sm:w-auto">
          <Eye className="h-4 w-4" />
          Revisar expediente
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Expediente Jurídico del Comercio</DialogTitle>
          <DialogDescription>
            Revise los documentos obligatorios y defina si el comercio avanza o se rechaza.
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
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Actividad económica</p>
            <p className="mt-1 text-sm text-foreground">{businessLine}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Redescuento</p>
            <p className="mt-1 text-sm text-foreground">{redescuentoLabel}</p>
          </div>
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
              {requiredDocuments.filter((document) => document.url).length}/{requiredDocuments.length} listos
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
                      {document.url ? "Documento cargado y listo para revisión." : "Documento no disponible en este expediente."}
                    </p>
                  </div>
                </div>
                {document.url ? (
                  <a
                    href={document.url}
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
              Motivo de rechazo
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{rejectionReason}</p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="text-xs text-muted-foreground">
            Si se rechaza el comercio, el proceso queda finalizado y no debe avanzar a credenciales.
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {canReject && (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setRejectDialogOpen(true)}
                disabled={loadingAction !== null}
              >
                Solicitar rechazo
              </Button>
            )}
            <Button
              type="button"
              onClick={handleApprove}
              disabled={loadingAction !== null || (!isAdmin && (!canComplianceApprove || !hasCompleteRequiredDocuments))}
              className="gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loadingAction === "approve" ? "Aprobando..." : "Aprobar"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>

      <Dialog
        open={rejectDialogOpen}
        onOpenChange={(nextOpen) => {
          setRejectDialogOpen(nextOpen);
          if (!nextOpen && loadingAction !== "reject") {
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader className="space-y-2">
            <DialogTitle>Solicitar rechazo del trámite</DialogTitle>
            <DialogDescription>
              Registre el motivo del rechazo para devolver las observaciones al Comercio Aliado.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-sm font-semibold text-foreground">{businessName}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              NIT {nit} · El motivo es obligatorio antes de continuar.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <XCircle className="h-4 w-4 text-rose-600" />
              Motivo del rechazo
            </div>
            <Textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="Explique con claridad el motivo del rechazo jurídico para dejar trazabilidad."
              className="mt-3 min-h-32"
              disabled={loadingAction === "reject"}
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setRejectReason("");
              }}
              disabled={loadingAction === "reject"}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleReject}
              disabled={loadingAction !== null || rejectReason.trim().length < 10}
            >
              {loadingAction === "reject" ? "Guardando rechazo..." : "Enviar solicitud de rechazo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
