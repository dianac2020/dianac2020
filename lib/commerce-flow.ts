import { ADVISOR_DOCUMENT_DEFINITIONS, type AdvisorDocumentKey } from "@/lib/advisor-module";

export const COMMERCE_INITIAL_STATUS = "PENDING";
export const COMMERCE_STATUS_APPROVED = "APPROVED";
export const COMMERCE_STATUS_REJECTED = "REJECTED";
export const COMMERCE_STATUS_ACTIVE = "ACTIVE";
export const COMMERCE_STAGE_LEGAL_VALIDATION = "LEGAL_VALIDATION";
export const COMMERCE_STAGE_FIELD_VALIDATION = "FIELD_VALIDATION";
export const COMMERCE_STAGE_MANAGER_APPROVED = "MANAGER_APPROVED";
export const COMMERCE_STAGE_COMPLETED = "COMPLETED";
export const COMPLIANCE_DECISION_APPROVED = "APPROVED";
export const COMPLIANCE_DECISION_REJECTED = "REJECTED";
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

const COMMERCE_DOCUMENT_TYPE_ALIASES: Record<AdvisorDocumentKey, string[]> = {
  CAMARA_COMERCIO: ["CAMARA_COMERCIO", "CCB"],
  RUT: ["RUT"],
  DECLARACION_JURAMENTADA: ["DECLARACION_JURAMENTADA"],
  AUTORIZACION_CONSULTA: ["AUTORIZACION_CONSULTA"],
  CEDULA_REPRESENTANTE: ["CEDULA_REPRESENTANTE"],
  ESTADOS_FINANCIEROS: ["ESTADOS_FINANCIEROS", "FINANCIAL_STATES"],
  FOTO_FACHADA: ["FOTO_FACHADA", "FACADE_PHOTO"],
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
      return "Aprobado";
    case COMMERCE_STATUS_REJECTED:
      return "Rechazado";
    default:
      return "Pendiente";
  }
}

export function getCommerceStageLabel(onboardingStep: string, status: string) {
  if (status === COMMERCE_STATUS_REJECTED) {
    if (
      onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION ||
      onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED
    ) {
      return "Validación en Campo";
    }

    return "Validación Jurídica";
  }

  if (
    status === COMMERCE_STATUS_APPROVED ||
    status === COMMERCE_STATUS_ACTIVE ||
    onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED ||
    onboardingStep === COMMERCE_STAGE_COMPLETED
  ) {
    return "Creación de Contrato MF";
  }

  if (onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION) {
    return "Validación en Campo";
  }

  return "Validación Jurídica";
}

export function getCommerceTrackingObservation(status: string, onboardingStep: string) {
  if (status === COMMERCE_STATUS_REJECTED) {
    if (
      onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION ||
      onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED
    ) {
      return "El comercio fue rechazado durante la visita de validación en campo realizada por Alcanos.";
    }

    return "El expediente fue rechazado en validación jurídica. Revise el motivo indicado por cumplimiento antes de volver a radicar.";
  }

  if (
    status === COMMERCE_STATUS_APPROVED ||
    status === COMMERCE_STATUS_ACTIVE ||
    onboardingStep === COMMERCE_STAGE_MANAGER_APPROVED ||
    onboardingStep === COMMERCE_STAGE_COMPLETED
  ) {
    return "El comercio completó la validación jurídica y avanza a la creación de contrato y activación operativa con MF.";
  }

  if (onboardingStep === COMMERCE_STAGE_FIELD_VALIDATION) {
    return "La validación jurídica fue aprobada. El expediente quedó pendiente para la validación en campo del flujo Alcanos.";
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
  return ADVISOR_RADICATION_DOCUMENTS.map((document) => ({
    key: document.key,
    label: document.label,
  }));
}

export function getCommerceDocumentUrl(
  attachments: Array<{ type: string; url: string }>,
  documentKey: AdvisorDocumentKey,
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
