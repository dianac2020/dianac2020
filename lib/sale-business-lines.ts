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
export const MIXED_SALE_OPERATION_PREFIX = "V";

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

export function getSaleOperationPrefixForBusinessLines(rawValues: string[]) {
  const resolvedPrefixes = Array.from(
    new Set(
      rawValues
        .map((value) => getSaleBusinessLinePrefix(value))
        .filter((prefix): prefix is NonNullable<ReturnType<typeof getSaleBusinessLinePrefix>> => Boolean(prefix)),
    ),
  );

  if (resolvedPrefixes.length === 0) {
    return null;
  }

  if (resolvedPrefixes.length === 1) {
    return resolvedPrefixes[0];
  }

  return MIXED_SALE_OPERATION_PREFIX;
}

export function buildSaleOperationCode(prefix: string, sequence: number) {
  return `${prefix}-${String(sequence).padStart(3, "0")}`;
}
