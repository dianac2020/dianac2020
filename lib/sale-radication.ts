import { z } from "zod";
import { resolveSaleBusinessLine } from "@/lib/sale-business-lines";

export const SALE_SUPPORT_DEFINITIONS = [
  {
    key: "clientDocument",
    label: "Documento de identidad del cliente",
    accept: "image/*,application/pdf",
    folder: "sales/client-document",
    evidenceType: "CLIENT_ID_DOCUMENT",
    requiresGps: false,
  },
  {
    key: "financingApproval",
    label: "Soporte de aprobación de financiación",
    accept: "image/*,application/pdf",
    folder: "sales/financing-approval",
    evidenceType: "FINANCING_APPROVAL_SUPPORT",
    requiresGps: false,
  },
  {
    key: "productPhoto",
    label: "Foto del producto",
    accept: "image/*",
    folder: "sales/product-photo",
    evidenceType: "PRODUCT_PHOTO",
    requiresGps: false,
  },
  {
    key: "serialPhoto",
    label: "Foto del serial",
    accept: "image/*",
    folder: "sales/serial-photo",
    evidenceType: "PRODUCT_SERIAL_PHOTO",
    requiresGps: false,
  },
  {
    key: "deliveryPhoto",
    label: "Foto de la entrega del producto en el lugar",
    accept: "image/*",
    folder: "sales/delivery-photo",
    evidenceType: "PRODUCT_DELIVERY_EVIDENCE",
    requiresGps: true,
  },
  {
    key: "plateOrSerialPhoto",
    label: "Foto de la placa o serial",
    accept: "image/*",
    folder: "sales/plate-or-serial-photo",
    evidenceType: "PRODUCT_PLATE_OR_SERIAL_PHOTO",
    requiresGps: false,
  },
] as const;

export type SaleSupportKey = (typeof SALE_SUPPORT_DEFINITIONS)[number]["key"];
export const ITEM_SPECIFIC_SALE_SUPPORT_KEYS = [
  "productPhoto",
  "serialPhoto",
  "plateOrSerialPhoto",
  "deliveryPhoto",
] as const satisfies readonly SaleSupportKey[];
export type ItemSpecificSaleSupportKey = (typeof ITEM_SPECIFIC_SALE_SUPPORT_KEYS)[number];

type SaleRadicationRule = {
  businessLine: string;
  requiresReference: boolean;
  identifierLabel: string | null;
  requiredSupports: SaleSupportKey[];
};

const SALE_RADICATION_RULES: Record<string, SaleRadicationRule> = {
  Construcción: {
    businessLine: "Construcción",
    requiresReference: false,
    identifierLabel: null,
    requiredSupports: ["clientDocument", "deliveryPhoto", "financingApproval"],
  },
  Electrodomésticos: {
    businessLine: "Electrodomésticos",
    requiresReference: true,
    identifierLabel: "Serial",
    requiredSupports: [
      "clientDocument",
      "productPhoto",
      "serialPhoto",
      "deliveryPhoto",
      "financingApproval",
    ],
  },
  Tecnología: {
    businessLine: "Tecnología",
    requiresReference: true,
    identifierLabel: "Serial",
    requiredSupports: [
      "clientDocument",
      "productPhoto",
      "serialPhoto",
      "deliveryPhoto",
      "financingApproval",
    ],
  },
  Movilidad: {
    businessLine: "Movilidad",
    requiresReference: true,
    identifierLabel: "Placa o Serial",
    requiredSupports: [
      "clientDocument",
      "productPhoto",
      "plateOrSerialPhoto",
      "deliveryPhoto",
      "financingApproval",
    ],
  },
};

export type SaleItemDraftInput = {
  businessLine: string;
  description: string;
  reference?: string | null;
  itemIdentifier?: string | null;
  quantity: number;
  unitValue: number;
};

export type SaleItemNormalized = {
  businessLine: string;
  description: string;
  reference: string | null;
  itemIdentifier: string | null;
  itemIdentifierLabel: string | null;
  quantity: number;
  unitValue: number;
  totalValue: number;
};

export function buildSaleSupportInputName(key: SaleSupportKey) {
  return `support_${key}`;
}

export function buildSaleItemSupportInputName(itemId: string, key: ItemSpecificSaleSupportKey) {
  return `support_item_${itemId}_${key}`;
}

export function getSaleSupportDefinition(key: SaleSupportKey) {
  return SALE_SUPPORT_DEFINITIONS.find((definition) => definition.key === key) ?? null;
}

export function isItemSpecificSaleSupportKey(key: SaleSupportKey): key is ItemSpecificSaleSupportKey {
  return ITEM_SPECIFIC_SALE_SUPPORT_KEYS.includes(key as ItemSpecificSaleSupportKey);
}

export function getSaleRadicationRule(rawBusinessLine: string) {
  const resolved = resolveSaleBusinessLine(rawBusinessLine);
  if (!resolved) {
    return null;
  }

  return SALE_RADICATION_RULES[resolved.value] ?? null;
}

export function getNormalizedSaleBusinessLines(rawBusinessLines: string[]) {
  const normalizedBusinessLines = new Set<string>();

  for (const businessLine of rawBusinessLines) {
    const rule = getSaleRadicationRule(businessLine);
    if (!rule) {
      continue;
    }

    normalizedBusinessLines.add(rule.businessLine);
  }

  return Array.from(normalizedBusinessLines);
}

export function getRequiredSaleSupportKeys(rawBusinessLines: string[]) {
  const orderedKeys = new Set<SaleSupportKey>();

  for (const businessLine of getNormalizedSaleBusinessLines(rawBusinessLines)) {
    const rule = SALE_RADICATION_RULES[businessLine];
    if (!rule) {
      continue;
    }

    for (const supportKey of rule.requiredSupports) {
      orderedKeys.add(supportKey);
    }
  }

  return Array.from(orderedKeys);
}

export function getRequiredSaleSupportDefinitions(rawBusinessLines: string[]) {
  return getRequiredSaleSupportKeys(rawBusinessLines)
    .map((key) => getSaleSupportDefinition(key))
    .filter((definition): definition is NonNullable<typeof definition> => Boolean(definition));
}

export function getGlobalSaleSupportDefinitions(rawBusinessLines: string[]) {
  return getRequiredSaleSupportDefinitions(rawBusinessLines).filter(
    (definition) => !isItemSpecificSaleSupportKey(definition.key),
  );
}

export function getItemSpecificSaleSupportDefinitions(rawBusinessLine: string) {
  const rule = getSaleRadicationRule(rawBusinessLine);
  if (!rule) {
    return [];
  }

  return rule.requiredSupports
    .filter(isItemSpecificSaleSupportKey)
    .map((key) => getSaleSupportDefinition(key))
    .filter(
      (
        definition,
      ): definition is Extract<
        (typeof SALE_SUPPORT_DEFINITIONS)[number],
        { key: ItemSpecificSaleSupportKey }
      > => Boolean(definition),
    );
}

const saleItemBaseSchema = z.object({
  businessLine: z.string().trim().min(1, "Debe seleccionar una línea de negocio"),
  description: z.string().trim().min(1, "La descripción es obligatoria"),
  reference: z.string().trim().optional().nullable(),
  itemIdentifier: z.string().trim().optional().nullable(),
  quantity: z.number().int("La cantidad debe ser un número entero").positive("La cantidad debe ser mayor a cero"),
  unitValue: z.number().positive("El valor unitario debe ser mayor a cero"),
});

const saleItemsSchema = z.array(saleItemBaseSchema).min(1, "Debe registrar al menos una fila");

export function validateSaleItems(items: SaleItemDraftInput[]) {
  const parsed = saleItemsSchema.safeParse(items);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      success: false as const,
      error: firstIssue?.message || "La estructura de productos de la venta es inválida",
    };
  }

  const normalizedItems: SaleItemNormalized[] = [];

  for (const item of parsed.data) {
    const rule = getSaleRadicationRule(item.businessLine);
    if (!rule) {
      return {
        success: false as const,
        error: `La línea de negocio "${item.businessLine}" no es válida para radicar la venta`,
      };
    }

    const normalizedReference = rule.requiresReference ? item.reference?.trim() || null : null;
    const normalizedIdentifier = rule.identifierLabel ? item.itemIdentifier?.trim() || null : null;

    if (rule.requiresReference && !normalizedReference) {
      return {
        success: false as const,
        error: `La referencia es obligatoria para ${rule.businessLine}`,
      };
    }

    if (rule.identifierLabel && !normalizedIdentifier) {
      return {
        success: false as const,
        error: `${rule.identifierLabel} es obligatorio para ${rule.businessLine}`,
      };
    }

    normalizedItems.push({
      businessLine: rule.businessLine,
      description: item.description.trim(),
      reference: normalizedReference,
      itemIdentifier: normalizedIdentifier,
      itemIdentifierLabel: rule.identifierLabel,
      quantity: item.quantity,
      unitValue: item.unitValue,
      totalValue: item.quantity * item.unitValue,
    });
  }

  return {
    success: true as const,
    items: normalizedItems,
  };
}

type FlatSaleSupportPayload = Partial<Record<SaleSupportKey, string | string[] | null | undefined>>;
type NestedSaleSupportPayload = {
  global?: FlatSaleSupportPayload;
  items?: Array<{
    itemIndex: number;
    supportUrls?: FlatSaleSupportPayload;
  }>;
};
type SaleSupportPayload = FlatSaleSupportPayload | NestedSaleSupportPayload;
type NormalizedSaleSupportPayload = {
  global: FlatSaleSupportPayload;
  items: Array<{
    itemIndex: number;
    supportUrls: FlatSaleSupportPayload;
  }>;
};

function flattenSupportUrlsToStrings(raw: string | string[] | null | undefined): string[] {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => Boolean(item));
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? [trimmed] : [];
  }
  return [];
}

export function validateSaleSupportPayload(input: {
  items: SaleItemNormalized[];
  supportUrls: SaleSupportPayload;
}) {
  const globalDefinitions = getGlobalSaleSupportDefinitions(input.items.map((item) => item.businessLine));

  const hasNestedSupportPayload =
    typeof input.supportUrls === "object" &&
    input.supportUrls !== null &&
    ("global" in input.supportUrls || "items" in input.supportUrls);
  const nestedSupportPayload = hasNestedSupportPayload ? (input.supportUrls as NestedSaleSupportPayload) : null;

  const normalizedSupportPayload: NormalizedSaleSupportPayload =
    hasNestedSupportPayload
      ? {
          global: nestedSupportPayload?.global ?? {},
          items: Array.isArray(nestedSupportPayload?.items)
            ? nestedSupportPayload.items.map((entry) => ({
                itemIndex: entry.itemIndex,
                supportUrls: entry.supportUrls ?? {},
              }))
            : [],
        }
      : {
          global: input.supportUrls as FlatSaleSupportPayload,
          items: [],
        };

  const hasItemSpecificSupports = input.items.some(
    (item) => getItemSpecificSaleSupportDefinitions(item.businessLine).length > 0,
  );

  if (globalDefinitions.length === 0 && !hasItemSpecificSupports) {
    return {
      success: false as const,
      error: "Debe seleccionar al menos una línea de negocio válida antes de cargar soportes",
    };
  }

  const evidences: Array<{
    key: SaleSupportKey;
    label: string;
    url: string;
    evidenceType: string;
    requiresGps: boolean;
  }> = [];

  for (const definition of globalDefinitions) {
    const urls = flattenSupportUrlsToStrings(normalizedSupportPayload.global[definition.key]);
    if (urls.length === 0) {
      return {
        success: false as const,
        error: `Debe cargar ${definition.label.toLowerCase()}`,
      };
    }

    for (const url of urls) {
      evidences.push({
        key: definition.key,
        label: definition.label,
        url,
        evidenceType: definition.evidenceType,
        requiresGps: definition.requiresGps,
      });
    }
  }

  for (const [itemIndex, item] of input.items.entries()) {
    const itemSpecificDefinitions = getItemSpecificSaleSupportDefinitions(item.businessLine);
    if (itemSpecificDefinitions.length === 0) {
      continue;
    }

    const itemSupportUrls =
      normalizedSupportPayload.items.find((entry) => entry.itemIndex === itemIndex)?.supportUrls ?? {};

    for (const definition of itemSpecificDefinitions) {
      const urls = flattenSupportUrlsToStrings(itemSupportUrls[definition.key]);
      if (urls.length === 0) {
        return {
          success: false as const,
          error: `Debe cargar ${definition.label.toLowerCase()} del ítem ${itemIndex + 1} (${item.businessLine})`,
        };
      }

      for (const url of urls) {
        evidences.push({
          key: definition.key,
          label: `${definition.label} ${itemIndex + 1}`,
          url,
          evidenceType: definition.evidenceType,
          requiresGps: definition.requiresGps,
        });
      }
    }
  }

  return {
    success: true as const,
    evidences,
  };
}
