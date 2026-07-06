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
