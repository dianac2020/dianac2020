import { ADVISOR_DOCUMENT_DEFINITIONS } from "@/lib/advisor-module";

export const ADVISOR_RADICATION_DOCUMENTS = ADVISOR_DOCUMENT_DEFINITIONS.filter(
  (document) => !("optional" in document && document.optional),
);

export const ADVISOR_OPTIONAL_RADICATION_DOCUMENTS = ADVISOR_DOCUMENT_DEFINITIONS.filter(
  (document) => "optional" in document && document.optional,
);

export const LEGACY_COMMERCE_DOCUMENT_TYPES = ["RUT", "CCB", "FINANCIAL_STATES"] as const;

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
    case "APPROVED":
      return "Aprobado";
    case "REJECTED":
      return "Rechazado";
    default:
      return "Pendiente";
  }
}

export function getCommerceStageLabel(onboardingStep: string, status: string) {
  if (status === "REJECTED") {
    return "Observación Jurídica";
  }

  if (status === "APPROVED" || onboardingStep === "MANAGER_APPROVED") {
    return "Creación de Contrato MF";
  }

  if (onboardingStep === "COMPLIANCE_APPROVED") {
    return "Visita Técnica Avanti";
  }

  return "Validación Jurídica";
}

export function getCommerceTrackingObservation(status: string, onboardingStep: string) {
  if (status === "REJECTED") {
    return "El expediente fue rechazado por Cumplimiento. Revise los documentos, ajuste la radicación y solicite la observación jurídica detallada.";
  }

  if (status === "APPROVED" || onboardingStep === "MANAGER_APPROVED") {
    return "El comercio completó la validación jurídica y avanza a la creación de contrato y activación operativa con MF.";
  }

  if (onboardingStep === "COMPLIANCE_APPROVED") {
    return "La validación jurídica fue superada. El expediente se encuentra en coordinación de visita técnica Avanti.";
  }

  return "La radicación está en revisión jurídica inicial. Espere el concepto de Cumplimiento para avanzar a la siguiente etapa.";
}
