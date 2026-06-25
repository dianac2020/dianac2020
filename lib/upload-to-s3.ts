"use client";

export async function uploadFileToS3(file: File, folder: string) {
  const response = await fetch("/api/uploads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      size: file.size,
      folder,
    }),
  });

  const result = (await response.json()) as {
    uploadUrl?: string;
    url?: string;
    key?: string;
    error?: string;
  };
  if (!response.ok || !result.uploadUrl || !result.url || !result.key) {
    throw new Error(result.error || "No se pudo preparar la carga del archivo");
  }

  const uploadResponse = await fetch(result.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
      "x-amz-server-side-encryption": "AES256",
    },
    body: file,
  });

  if (!uploadResponse.ok) {
    throw new Error("No se pudo cargar el archivo en S3");
  }

  return {
    key: result.key,
    url: result.url,
    fileName: file.name,
    contentType: file.type,
  };
}
