export type SaleEvidenceSummary = {
  id?: string;
  type: string;
  url: string;
  gpsLat?: string | number | null;
  gpsLong?: string | number | null;
};

export type SaleTraceStep = {
  label: string;
  done: boolean;
};

export function getSaleSupportSummary(evidences: SaleEvidenceSummary[]) {
  const clientIdPhoto =
    evidences.find((e) => e.type === "CLIENT_ID_DOCUMENT" || e.type === "CLIENT_PHOTO") ?? null;
  const productPhoto =
    evidences.find((e) => e.type === "PRODUCT_DELIVERY_EVIDENCE" || e.type === "PRODUCT_DELIVERY_PHOTO") ?? null;
  const hasGps = productPhoto?.gpsLat != null && productPhoto?.gpsLong != null;

  return {
    clientIdPhoto,
    productPhoto,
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
