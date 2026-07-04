import type { AdvisorDocumentKey } from "@/lib/advisor-module";

export type AdvisorDirectoryItem = {
  id: string;
  codigoAsesor: string | null;
  name: string;
  cedula: string | null;
  actividadEconomica: string | null;
  productoVender: string | null;
  active: boolean;
  rutUrl: string | null;
  documents: Partial<Record<AdvisorDocumentKey, string | null>>;
};
