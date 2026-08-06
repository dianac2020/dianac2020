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

export type FinancialEntityFilterOption = {
  value: string;
  label: string;
};

export function mergeFinancialEntityFilterOptions(
  rawDistinctFinancialEntities: string[],
): FinancialEntityFilterOption[] {
  const staticOptions: FinancialEntityFilterOption[] = FINANCIAL_ENTITY_OPTIONS.filter(
    (option) => option.value !== "OTRO",
  ).map((option) => ({ value: option.value, label: option.label }));

  const staticValuesNormalized = new Set(
    staticOptions.map((option) => option.value.toUpperCase()),
  );

  const dynamicOptions: FinancialEntityFilterOption[] = [];
  const dynamicValuesNormalized = new Set<string>();

  for (const rawValue of rawDistinctFinancialEntities) {
    const normalized = (rawValue ?? "").trim();
    if (!normalized) continue;
    if (normalized.toUpperCase() === "OTRO") continue;

    const upper = normalized.toUpperCase();
    if (staticValuesNormalized.has(upper)) continue;
    if (dynamicValuesNormalized.has(upper)) continue;

    dynamicValuesNormalized.add(upper);
    const fallbackLabel = getFinancialEntityLabel(normalized);
    dynamicOptions.push({ value: normalized, label: fallbackLabel });
  }

  dynamicOptions.sort((a, b) => a.label.localeCompare(b.label, "es"));

  return [...staticOptions, ...dynamicOptions];
}

const BUSINESS_LINE_PASTEL_PRESETS: Record<string, string> = {
  MOVILIDAD:
    "bg-[#ffece3] border-orange-200 text-orange-800/80 hover:bg-[#ffece3]",
  CONSTRUCCION:
    "bg-[#feffda] border-amber-200 text-amber-800/80 hover:bg-[#feffda]",
  ELECTRODOMESTICOS:
    "bg-[#deffa0] border-green-200 text-green-800/75 hover:bg-[#deffa0]",
  TECNOLOGIA:
    "bg-[#d0fff8] border-teal-200 text-teal-800/75 hover:bg-[#d0fff8]",
};

function normalizeBusinessLineKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

export function getBusinessLineBadgeClassName(businessLine?: string | null): string {
  const normalized = normalizeBusinessLineKey(businessLine ?? "");
  if (!normalized) {
    return "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-100";
  }

  const direct = BUSINESS_LINE_PASTEL_PRESETS[normalized];
  if (direct) {
    return direct;
  }

  for (const key of Object.keys(BUSINESS_LINE_PASTEL_PRESETS)) {
    if (normalized.includes(key)) {
      return BUSINESS_LINE_PASTEL_PRESETS[key];
    }
  }

  return "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-100";
}
