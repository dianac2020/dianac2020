export const SALE_BUSINESS_LINE_OPTIONS = [
  {
    value: "Movilidad",
    label: "Movilidad",
    prefix: "M",
  },
  {
    value: "Tecnología",
    label: "Tecnología",
    prefix: "T",
  },
  {
    value: "Electrodomésticos",
    label: "Electrodomésticos",
    prefix: "E",
  },
  {
    value: "Construcción",
    label: "Construcción",
    prefix: "C",
  },
] as const;

export type SaleBusinessLineValue = (typeof SALE_BUSINESS_LINE_OPTIONS)[number]["value"];

function normalizeBusinessLineValue(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function resolveSaleBusinessLine(rawValue: string) {
  const normalizedValue = normalizeBusinessLineValue(rawValue);

  return (
    SALE_BUSINESS_LINE_OPTIONS.find((option) => normalizeBusinessLineValue(option.value) === normalizedValue) ?? null
  );
}

export function getSaleBusinessLinePrefix(rawValue: string) {
  return resolveSaleBusinessLine(rawValue)?.prefix ?? null;
}

export function buildSaleOperationCode(prefix: string, sequence: number) {
  return `${prefix}-${String(sequence).padStart(3, "0")}`;
}
