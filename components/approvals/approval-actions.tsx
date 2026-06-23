'use client'

import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { complianceApproveCommerce, managerApproveCommerce, rejectCommerce } from "@/app/actions";

export function ApprovalActions({
  commerceId,
  onboardingStep,
  role,
}: {
  commerceId: string;
  onboardingStep: string;
  role: string;
}) {
  const canComplianceApprove = (role === "ADMIN" || role === "OFICIAL_CUMPLIMIENTO") && onboardingStep === "DOCS_UPLOADED";
  const canManagerApprove = (role === "ADMIN" || role === "GESTOR_VANTI") && onboardingStep === "COMPLIANCE_APPROVED";
  const canReject = role === "ADMIN" || role === "OFICIAL_CUMPLIMIENTO" || role === "GESTOR_VANTI";

  const approvalStage =
    onboardingStep === "DOCS_UPLOADED"
      ? "COMPLIANCE"
      : onboardingStep === "COMPLIANCE_APPROVED"
        ? "MANAGER"
        : null;
  const showApprove = approvalStage !== null;
  const canApprove = approvalStage === "COMPLIANCE" ? canComplianceApprove : approvalStage === "MANAGER" ? canManagerApprove : false;
  const approveLabel = approvalStage === "COMPLIANCE" ? "Aprobar" : "Aprobar final";
  const approveDisabledReason =
    approvalStage === "COMPLIANCE"
      ? "Disponible para Cumplimiento"
      : approvalStage === "MANAGER"
        ? "Disponible para Gestor comercial"
        : "";

  const buttonCount = (showApprove ? 1 : 0) + (canReject ? 1 : 0);
  const singleButtonClass = buttonCount === 1 ? "col-span-2" : "";

  return (
    <div className="grid grid-cols-2 gap-2 w-full">
      {showApprove && (
        <Button
          size="sm"
          className={`w-full ${singleButtonClass}`}
          disabled={!canApprove}
          variant={canApprove ? "default" : "outline"}
          title={canApprove ? undefined : approveDisabledReason}
          onClick={
            canApprove
              ? async () => {
                  const result =
                    approvalStage === "COMPLIANCE"
                      ? await complianceApproveCommerce(commerceId)
                      : await managerApproveCommerce(commerceId);
                  if (result.success) toast.success(approvalStage === "COMPLIANCE" ? "Aprobado por cumplimiento" : "Aprobado por gestor");
                  else toast.error(result.error || "Error");
                }
              : undefined
          }
        >
          {approveLabel}
        </Button>
      )}

      {canReject && (
        <Button
          size="sm"
          className={`w-full ${singleButtonClass}`}
          variant="destructive"
          onClick={async () => {
            const result = await rejectCommerce(commerceId);
            if (result.success) toast.success("Comercio rechazado");
            else toast.error(result.error || "Error");
          }}
        >
          Rechazar
        </Button>
      )}
    </div>
  );
}
