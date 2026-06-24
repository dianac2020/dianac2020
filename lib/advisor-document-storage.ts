type UploadAdvisorDocumentResult = {
  url: string | null;
  warning?: string;
};

export async function uploadAdvisorDocument(file: File, key: string): Promise<UploadAdvisorDocumentResult> {
  if (!file.name) {
    return { url: null };
  }

  return {
    url: null,
    warning: "La carga de documentos de asesores fue migrada a persistencia en base de datos.",
  };
}
