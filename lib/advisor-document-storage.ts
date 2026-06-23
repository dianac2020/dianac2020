import { put } from "@vercel/blob";
import { saveMockUpload } from "@/lib/mock-upload-storage";

type UploadAdvisorDocumentResult = {
  url: string | null;
  warning?: string;
};

function shouldUseVercelBlob() {
  return Boolean(
    process.env.VERCEL ||
      process.env.BLOB_READ_WRITE_TOKEN ||
      process.env.BLOB_STORE_ID,
  );
}

export async function uploadAdvisorDocument(file: File, key: string): Promise<UploadAdvisorDocumentResult> {
  if (!file.name) {
    return { url: null };
  }

  if (shouldUseVercelBlob()) {
    try {
      const blob = await put(`${key}/${file.name}`, file, {
        access: "public",
        addRandomSuffix: true,
      });

      return { url: blob.url };
    } catch {
      return {
        url: null,
        warning:
          "No se pudo adjuntar el RUT en Vercel Blob. El asesor fue creado sin documento adjunto.",
      };
    }
  }

  return { url: await saveMockUpload(file, key) };
}
