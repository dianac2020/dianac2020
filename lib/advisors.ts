export type AdvisorDirectoryItem = {
  id: string;
  codigoAsesor: string | null;
  cedula: string | null;
  name: string;
  email: string;
  direccionResidencia: string | null;
  cedulaDocumentoUrl: string | null;
  hojaVidaUrl: string | null;
  active: boolean;
};

export type AdvisorPerformanceSummaryItem = {
  advisor: AdvisorDirectoryItem;
  linkedCommerces: number;
  totalSales: number;
  generatedCommissions: number;
  status: string;
};

export type AdvisorFilterOption = {
  id: string;
  label: string;
};

export function buildAdvisorDisplayLabel(advisor: {
  name?: string | null;
  email?: string | null;
  codigoAsesor?: string | null;
}) {
  const normalizedName = advisor.name?.trim();
  const normalizedEmail = advisor.email?.trim();
  const normalizedCode = advisor.codigoAsesor?.trim();
  const primaryLabel = normalizedName || normalizedEmail || "Asesor sin nombre";

  return normalizedCode ? `${primaryLabel} (${normalizedCode})` : primaryLabel;
}
