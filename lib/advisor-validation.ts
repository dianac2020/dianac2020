import { z } from "zod";
import {
  ADVISOR_DOCUMENT_DEFINITIONS,
  type AdvisorDocumentKey,
} from "@/lib/advisor-module";

export const advisorRegistrationSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  cedula: z.string().trim().min(1, "La cédula es obligatoria"),
  actividadEconomica: z.string().trim().min(1, "La actividad económica es obligatoria"),
  productoVender: z.string().trim().min(1, "El producto a vender es obligatorio"),
});

export const REQUIRED_ADVISOR_DOCUMENT_DEFINITIONS = ADVISOR_DOCUMENT_DEFINITIONS.filter(
  (document) => !("optional" in document && document.optional),
);

export const REQUIRED_ADVISOR_DOCUMENT_KEYS = REQUIRED_ADVISOR_DOCUMENT_DEFINITIONS.map(
  (document) => document.key,
);

export type AdvisorRegistrationFields = z.infer<typeof advisorRegistrationSchema>;

export function getMissingRequiredAdvisorDocuments(
  availability: Partial<Record<AdvisorDocumentKey, boolean>>,
) {
  return REQUIRED_ADVISOR_DOCUMENT_DEFINITIONS.filter((document) => !availability[document.key]);
}

export function buildAdvisorDocumentAvailability(
  selectedDocumentNames: Partial<Record<AdvisorDocumentKey, string>>,
  existingDocuments?: Partial<Record<AdvisorDocumentKey, string | null>>,
) {
  return Object.fromEntries(
    ADVISOR_DOCUMENT_DEFINITIONS.map((document) => [
      document.key,
      Boolean(selectedDocumentNames[document.key] || existingDocuments?.[document.key]),
    ]),
  ) as Partial<Record<AdvisorDocumentKey, boolean>>;
}
