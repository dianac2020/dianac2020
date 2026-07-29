import { ADVISOR_DOCUMENT_DEFINITIONS, type AdvisorDocumentKey } from "@/lib/advisor-module";
import { BANK_CERTIFICATION_ATTACHMENT_TYPE } from "@/lib/commerce-banking";

export const COMMERCE_INITIAL_STATUS = "PENDING";
export const COMMERCE_STATUS_APPROVED = "APPROVED";
export const COMMERCE_STATUS_REJECTED = "REJECTED";
export const COMMERCE_STATUS_ACTIVE = "ACTIVE";
export const COMMERCE_STATUS_CHANGES_REQUIRED = "CHANGES_REQUIRED";
export const COMMERCE_STAGE_LEGAL_VALIDATION = "LEGAL_VALIDATION";
export const COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED = "LEGAL_CORRECTION_REQUIRED";
export const COMMERCE_STAGE_FIELD_VALIDATION = "FIELD_VALIDATION";
export const COMMERCE_STAGE_MANAGER_APPROVED = "MANAGER_APPROVED";
export const COMMERCE_STAGE_COMPLETED = "COMPLETED";
export const COMPLIANCE_DECISION_APPROVED = "APPROVED";
export const COMPLIANCE_DECISION_REJECTED = "REJECTED";
export const COMPLIANCE_REJECTION_SUBSANABLE = "SUBSANABLE";
export const COMPLIANCE_REJECTION_TERMINAL = "TERMINAL";
export const AVANTI_STATUS_PENDING = "PENDING";
export const AVANTI_STATUS_APPROVED = "APPROVED";
export const AVANTI_STATUS_REJECTED = "REJECTED";

export const ADVISOR_RADICATION_DOCUMENTS = ADVISOR_DOCUMENT_DEFINITIONS.filter(
  (document) => !("optional" in document && document.optional),
);

export const ADVISOR_OPTIONAL_RADICATION_DOCUMENTS = ADVISOR_DOCUMENT_DEFINITIONS.filter(
  (document) => "optional" in document && document.optional,
);

export const LEGACY_COMMERCE_DOCUMENT_TYPES = ["RUT", "CCB", "FINANCIAL_STATES"] as const;

export type CommerceDocumentKey = AdvisorDocumentKey | typeof BANK_CERTIFICATION_ATTACHMENT_TYPE;

const COMMERCE_DOCUMENT_TYPE_ALIASES: Record<CommerceDocumentKey, string[]> = {
  CAMARA_COMERCIO: ["CAMARA_COMERCIO", "CCB"],
  RUT: ["RUT"],
  DECLARACION_JURAMENTADA: ["DECLARACION_JURAMENTADA"],
  AUTORIZACION_CONSULTA: ["AUTORIZACION_CONSULTA"],
  CEDULA_REPRESENTANTE: ["CEDULA_REPRESENTANTE"],
  ESTADOS_FINANCIEROS: ["ESTADOS_FINANCIEROS", "FINANCIAL_STATES"],
  FOTO_FACHADA: ["FOTO_FACHADA", "FACADE_PHOTO"],
  BANK_CERTIFICATION: [BANK_CERTIFICATION_ATTACHMENT_TYPE],
};

export const COMMERCE_REDESCUENTO_OPTIONS = Array.from({ length: 19 }, (_, index) => {
  const percentage = 1 + index * 0.5;
  const value = percentage / 100;
  const hasDecimal = percentage % 1 !== 0;

  return {
    label: `${percentage.toLocaleString("es-CO", {
      minimumFractionDigits: hasDecimal ? 1 : 0,
      maximumFractionDigits: 1,
    })}%`,
    value: value.toString(),
  };
});

export function normalizeCommerceFolderSegment(value: string) {
  return value.trim().replace(/[^\dA-Za-z-]+/g, "_");
}

export function buildAdvisorCommerceScopePrefix(userId: string) {
  return `commerces/advisors/${userId}/`;
}

export function buildAdvisorCommerceUploadFolder(userId: string, advisorCode: string, nit: string) {
  return `${buildAdvisorCommerceScopePrefix(userId)}${normalizeCommerceFolderSegment(advisorCode)}/${normalizeCommerceFolderSegment(nit)}`;
}

export function getCommerceStatusLabel(status: string) {
  switch (status) {
    case COMMERCE_STATUS_ACTIVE:
      return "Activo";
    case COMMERCE_STATUS_APPROVED:
      return "Listo para Contrato";
    case COMMERCE_STATUS_REJECTED:
      return "Rechazado";
    case COMMERCE_STATUS_CHANGES_REQUIRED:
      return "Requiere ajustes";
    default:
      return "Pendiente";
  }
}

export function getCommerceStageLabel(onboardingStep: string, status: string) {
  if (status === COMMERCE_STATUS_CHANGES_REQUIRED) {
    if (onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED) {
      return "Corrección Jurídica";
    }

    return "Ajustes Pendientes";
  }

  if (status === COMMERCE_STATUS_REJECTED) {
    if (
      onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION ||
      onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED
    ) {
      return "Validación Supervisor del Contrato";
    }

    return "Validación Jurídica";
  }

  if (status === COMMERCE_STATUS_APPROVED || onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED) {
    return "Listo para Contrato";
  }

  if (status === COMMERCE_STATUS_ACTIVE || onboardingStep === COMMERCE_STAGE_COMPLETED) {
    return "Creación de Contrato MF";
  }

  if (onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION) {
    return "Validación Supervisor del Contrato";
  }

  return "Validación Jurídica";
}

export function getCommerceStageBadgeClassName(onboardingStep: string, status: string) {
  const label = getCommerceStageLabel(onboardingStep, status);

  switch (label) {
    case "Corrección Jurídica":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    case "Validación Supervisor del Contrato":
      return "bg-teal-50 text-teal-700 border border-teal-200";
    case "Listo para Contrato":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    case "Creación de Contrato MF":
      return "bg-indigo-50 text-indigo-700 border border-indigo-200";
    default:
      return "bg-blue-50 text-blue-700 border border-blue-200";
  }
}

export function getCommerceTrackingObservation(status: string, onboardingStep: string) {
  if (status === COMMERCE_STATUS_CHANGES_REQUIRED) {
    if (onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED) {
      return "Cumplimiento devolvió el expediente con observaciones subsanables. El asesor debe corregir los soportes y reenviar el caso para revisión jurídica.";
    }

    return "El expediente requiere ajustes antes de continuar con el flujo comercial.";
  }

  if (status === COMMERCE_STATUS_REJECTED) {
    if (
      onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION ||
      onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED
    ) {
      return "El comercio fue rechazado durante la validación del supervisor de contrato.";
    }

    return "El expediente fue rechazado en validación jurídica. Revise el motivo indicado por cumplimiento antes de volver a radicar.";
  }

  if (status === COMMERCE_STATUS_APPROVED || onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED) {
    return "El comercio quedó listo para contrato y pendiente de gestión contractual con MF.";
  }

  if (status === COMMERCE_STATUS_ACTIVE || onboardingStep === COMMERCE_STAGE_COMPLETED) {
    return "El comercio completó la validación jurídica y avanza a la creación de contrato y activación operativa con MF.";
  }

  if (onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION) {
    return "La validación jurídica fue aprobada. El expediente quedó pendiente para la validación del supervisor de contrato.";
  }

  return "La radicación está en revisión jurídica inicial. Espere el concepto de Cumplimiento para avanzar a la siguiente etapa.";
}

export function formatRedescuentoPercent(value: number | string) {
  const numericValue = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(numericValue)) {
    return "0%";
  }

  const percentage = numericValue * 100;
  const hasDecimal = percentage % 1 !== 0;

  return `${percentage.toLocaleString("es-CO", {
    minimumFractionDigits: hasDecimal ? 1 : 0,
    maximumFractionDigits: 1,
  })}%`;
}

export function isValidCommerceRedescuento(value: number) {
  return COMMERCE_REDESCUENTO_OPTIONS.some((option) => Number(option.value) === value);
}

export function getCommerceRequiredDocuments() {
  return [
    ...ADVISOR_RADICATION_DOCUMENTS.map((document) => ({
      key: document.key,
      label: document.label,
    })),
    {
      key: BANK_CERTIFICATION_ATTACHMENT_TYPE,
      label: "Certificación bancaria",
    },
  ] satisfies Array<{ key: CommerceDocumentKey; label: string }>;
}

export function getCommerceDocumentUrl(
  attachments: Array<{ type: string; url: string }>,
  documentKey: CommerceDocumentKey,
) {
  const aliases = COMMERCE_DOCUMENT_TYPE_ALIASES[documentKey];
  return attachments.find((attachment) => aliases.includes(attachment.type))?.url ?? null;
}

export function getComplianceDecisionLabel(decision?: string | null) {
  if (decision === COMPLIANCE_DECISION_APPROVED) {
    return "Aprobado";
  }

  if (decision === COMPLIANCE_DECISION_REJECTED) {
    return "Rechazado";
  }

  return "Pendiente";
}

export function getAvantiStatusLabel(status?: string | null) {
  switch (status) {
    case AVANTI_STATUS_APPROVED:
      return "Aprobado";
    case AVANTI_STATUS_REJECTED:
      return "Rechazado";
    default:
      return "Pendiente";
  }
}

export function buildCommerceCode(sequence: number) {
  return `COM-${String(sequence).padStart(3, "0")}`;
}
