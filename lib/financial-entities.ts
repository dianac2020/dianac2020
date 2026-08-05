export const FINANCIAL_ENTITY_OPTIONS = [
  { value: "ALCANOS", label: "Alcanos" },
  { value: "BANCO_BOGOTA", label: "Banco de Bogotá" },
  { value: "SURTIGAS", label: "Surtigas" },
  { value: "VANTI", label: "Vanti" },
  { value: "ADI", label: "Addi" },
  { value: "NEQUI", label: "Nequi" },
  { value: "DAVIPLATA", label: "Daviplata" },
  { value: "OTRO", label: "Otro" },
] as const;

export type FinancialEntity = (typeof FINANCIAL_ENTITY_OPTIONS)[number]["value"];

export const DEFAULT_FINANCIAL_ENTITY: FinancialEntity = "ALCANOS";

export function isValidFinancialEntity(value: string): value is FinancialEntity {
  return FINANCIAL_ENTITY_OPTIONS.some((option) => option.value === value);
}

export function getFinancialEntityLabel(value?: string | null) {
  const normalized = (value ?? "").trim();
  const found = FINANCIAL_ENTITY_OPTIONS.find((option) => option.value === normalized);
  if (found) {
    return found.label;
  }

  return normalized || FINANCIAL_ENTITY_OPTIONS[0].label;
}
