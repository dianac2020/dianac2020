import { put } from "@vercel/blob";
import { saveMockUpload } from "@/lib/mock-upload-storage";

type UploadAdvisorDocumentResult = {
  url: string | null;
  warning?: string;
};

function isVercelBlobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export async function uploadAdvisorDocument(file: File, key: string): Promise<UploadAdvisorDocumentResult> {
  if (!file.name) {
    return { url: null };
  }

  if (isVercelBlobConfigured()) {
    try {
      const blob = await put(`${key}/${file.name}`, file, {
        access: "public",
        addRandomSuffix: true,
      });

      return { url: blob.url };
    } catch {
      return {
        url: null,
        warning: "No se pudo adjuntar el RUT en almacenamiento productivo. El asesor fue creado sin documento.",
      };
    }
  }

  if (process.env.VERCEL) {
    return {
      url: null,
      warning: "El proyecto no tiene configurado Vercel Blob. El asesor fue creado sin documento adjunto.",
    };
  }

  return { url: await saveMockUpload(file, key) };
}
