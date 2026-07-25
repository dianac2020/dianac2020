export type SaleEvidenceSummary = {
  id?: string;
  type: string;
  url: string;
  gpsLat?: string | number | null;
  gpsLong?: string | number | null;
};

export type SaleSupportLink = {
  key: string;
  uniqueKey: string;
  label: string;
  evidence: SaleEvidenceSummary;
};

export type SaleTraceStep = {
  label: string;
  done: boolean;
};

const SALE_SUPPORT_TYPE_CONFIG = [
  {
    key: "clientDocument",
    label: "Documento de identidad del cliente",
    types: ["CLIENT_ID_DOCUMENT", "CLIENT_PHOTO"],
  },
  {
    key: "productPhoto",
    label: "Foto del producto",
    types: ["PRODUCT_PHOTO"],
  },
  {
    key: "serialPhoto",
    label: "Foto del serial",
    types: ["PRODUCT_SERIAL_PHOTO"],
  },
  {
    key: "plateOrSerialPhoto",
    label: "Foto de la placa o serial",
    types: ["PRODUCT_PLATE_OR_SERIAL_PHOTO"],
  },
  {
    key: "deliveryPhoto",
    label: "Foto de la entrega del producto en el lugar",
    types: ["PRODUCT_DELIVERY_EVIDENCE", "PRODUCT_DELIVERY_PHOTO"],
  },
  {
    key: "financingApproval",
    label: "Soporte de aprobación de financiación",
    types: ["FINANCING_APPROVAL_SUPPORT"],
  },
] as const;

function findEvidenceByTypes(evidences: SaleEvidenceSummary[], types: readonly string[]) {
  return evidences.filter((evidence) => types.includes(evidence.type));
}

export function getSaleSupportLinks(evidences: SaleEvidenceSummary[]): SaleSupportLink[] {
  return SALE_SUPPORT_TYPE_CONFIG.flatMap((config) => {
    const matchingEvidences = findEvidenceByTypes(evidences, config.types);
    if (matchingEvidences.length === 0) {
      return [];
    }

    return matchingEvidences.map((evidence, index) => ({
        uniqueKey: `${config.key}-${evidence.id ?? index}`,
        key: config.key,
        label: matchingEvidences.length > 1 ? `${config.label} ${index + 1}` : config.label,
        evidence,
      }));
  });
}

export function getSaleSupportSummary(evidences: SaleEvidenceSummary[]) {
  const supportLinks = getSaleSupportLinks(evidences);
  const clientIdPhoto = supportLinks.find((support) => support.key === "clientDocument")?.evidence ?? null;
  const productPhoto = supportLinks.find((support) => support.key === "deliveryPhoto")?.evidence ?? null;
  const financingApproval =
    supportLinks.find((support) => support.key === "financingApproval")?.evidence ?? null;
  const hasGps = productPhoto?.gpsLat != null && productPhoto?.gpsLong != null;

  return {
    clientIdPhoto,
    productPhoto,
    financingApproval,
    supportLinks,
    hasGps,
  };
}

export function getSalePortfolioTrace(evidences: SaleEvidenceSummary[], hasClient = true): SaleTraceStep[] {
  const supports = getSaleSupportSummary(evidences);
  const hasSupports = Boolean(supports.clientIdPhoto && supports.productPhoto);

  return [
    { label: "Venta registrada", done: true },
    { label: "Cliente identificado", done: hasClient },
    { label: "Soportes completos", done: hasSupports },
    { label: "Cola diaria de cartera", done: hasSupports },
  ];
}

export function getSalePortfolioStatus(evidences: SaleEvidenceSummary[], hasClient = true) {
  const supports = getSaleSupportSummary(evidences);
  const hasSupports = Boolean(supports.clientIdPhoto && supports.productPhoto);

  if (!hasClient) {
    return {
      label: "Pendiente cliente",
      tone: "warning" as const,
      description: "Aun falta identificar al cliente para continuar el flujo.",
    };
  }

  if (!hasSupports) {
    return {
      label: "Pendiente soportes",
      tone: "warning" as const,
      description: "La venta existe, pero aun no tiene ambos soportes exigidos.",
    };
  }

  return {
    label: "En cola de cartera",
    tone: "success" as const,
    description: supports.hasGps
      ? "La venta quedó lista para seguimiento dentro del flujo diario de cartera."
      : "La venta quedó lista para seguimiento dentro del flujo diario de cartera. La ubicacion es opcional y no frena el proceso.",
  };
}
