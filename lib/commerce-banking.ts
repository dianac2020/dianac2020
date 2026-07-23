export const BANK_CERTIFICATION_ATTACHMENT_TYPE = "BANK_CERTIFICATION";

export const COMMERCE_BANK_OPTIONS = [
  "Bancolombia",
  "Banco de Bogota",
  "Banco de Occidente",
  "Banco Popular",
  "BBVA",
  "Davivienda",
  "Itaú",
  "Banco Caja Social",
  "Banco AV Villas",
  "Scotiabank Colpatria",
  "Bancoomeva",
  "Finandina",
] as const;

export const COMMERCE_ACCOUNT_TYPE_OPTIONS = [
  { value: "AHORROS", label: "Ahorros" },
  { value: "CORRIENTE", label: "Corriente" },
] as const;

export function getCommerceAccountTypeLabel(value: string | null | undefined) {
  const normalized = value?.trim().toUpperCase();
  if (!normalized) {
    return "No definido";
  }

  return (
    COMMERCE_ACCOUNT_TYPE_OPTIONS.find((option) => option.value === normalized)?.label ??
    normalized
  );
}
