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
    detail?: string;
    missingEnv?: string[];
    code?: string;
  };
  if (!response.ok) {
    const suffix =
      result.missingEnv?.length
        ? ` (${result.missingEnv.join(", ")})`
        : result.detail
          ? ` (${result.detail})`
          : "";
    throw new Error(`${result.error || "No se pudo preparar la carga del archivo"}${suffix}`);
  }

  if (!result.uploadUrl || !result.url || !result.key) {
    throw new Error(result.error || "Respuesta inválida del servidor de cargas");
  }

  let uploadResponse: Response;
  try {
    uploadResponse = await fetch(result.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": file.type,
        "x-amz-server-side-encryption": "AES256",
      },
      body: file,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`No se pudo cargar el archivo en S3 (${message}). Revise CORS del bucket.`);
  }

  if (!uploadResponse.ok) {
    let responseText = "";
    try {
      responseText = (await uploadResponse.text()).slice(0, 300);
    } catch {
      responseText = "";
    }

    const statusSuffix = `${uploadResponse.status} ${uploadResponse.statusText}`.trim();
    const detailSuffix = responseText ? ` (${responseText})` : "";
    throw new Error(`No se pudo cargar el archivo en S3 (${statusSuffix})${detailSuffix}`);
  }

  return {
    key: result.key,
    url: result.url,
    fileName: file.name,
    contentType: file.type,
  };
}
