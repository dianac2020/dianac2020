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
    if (result.code === "AWS_ENV_MISSING") {
      return await uploadFileToS3ViaProxy(file, folder, result.detail);
    }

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
    return await uploadFileToS3ViaProxy(file, folder, message);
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

async function uploadFileToS3ViaProxy(file: File, folder: string, presignedErrorMessage?: string) {
  const formData = new FormData();
  formData.set("folder", folder);
  formData.set("file", file);

  const response = await fetch("/api/uploads/proxy", {
    method: "POST",
    body: formData,
  });

  const result = (await response.json()) as {
    key?: string;
    url?: string;
    error?: string;
    detail?: string;
    missingEnv?: string[];
    code?: string;
  };

  if (!response.ok || !result.key || !result.url) {
    const suffix =
      result.missingEnv?.length
        ? ` (${result.missingEnv.join(", ")})`
        : result.detail
          ? ` (${result.detail})`
          : presignedErrorMessage
            ? ` (${presignedErrorMessage})`
            : "";
    throw new Error(`${result.error || "No se pudo cargar el archivo en S3"}${suffix}`);
  }

  return {
    key: result.key,
    url: result.url,
    fileName: file.name,
    contentType: file.type,
  };
}
