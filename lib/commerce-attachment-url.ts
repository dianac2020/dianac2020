import { getS3ObjectKeyFromUrl } from "@/lib/s3";

const MOCK_PATH_PREFIXES = ["/mock-files/", "/mock-uploads/"] as const;

function normalizeUrl(rawUrl: string) {
  return rawUrl.trim();
}

function stripTrailingSlashes(value: string) {
  return value.replace(/\/+$/, "");
}

function getConfiguredS3BaseUrl() {
  const configuredUrl =
    process.env.AWS_S3_PUBLIC_BASE_URL?.trim() || process.env.NEXT_PUBLIC_S3_BUCKET_URL?.trim();

  return configuredUrl ? stripTrailingSlashes(configuredUrl) : null;
}

function isAmazonS3Host(hostname: string) {
  const normalizedHost = hostname.toLowerCase();

  return (
    normalizedHost === "s3.amazonaws.com" ||
    (normalizedHost.startsWith("s3.") && normalizedHost.endsWith(".amazonaws.com")) ||
    normalizedHost.includes(".s3.amazonaws.com") ||
    normalizedHost.includes(".s3.")
  );
}

export function isMockStorageUrl(rawUrl: string) {
  const normalizedUrl = normalizeUrl(rawUrl).toLowerCase();
  if (MOCK_PATH_PREFIXES.some((prefix) => normalizedUrl.startsWith(prefix))) {
    return true;
  }

  try {
    const parsed = new URL(normalizedUrl);
    return (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      MOCK_PATH_PREFIXES.some((prefix) => parsed.pathname.toLowerCase().startsWith(prefix))
    );
  } catch {
    return false;
  }
}

export function isS3StorageUrl(rawUrl: string) {
  const normalizedUrl = normalizeUrl(rawUrl);
  const configuredBaseUrl = getConfiguredS3BaseUrl();

  if (getS3ObjectKeyFromUrl(normalizedUrl)) {
    return true;
  }

  try {
    const parsed = new URL(normalizedUrl);

    if (configuredBaseUrl && normalizedUrl.startsWith(`${configuredBaseUrl}/`)) {
      return true;
    }

    return isAmazonS3Host(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateCommerceStorageUrl(rawUrl: string, label: string) {
  const normalizedUrl = normalizeUrl(rawUrl);
  if (!normalizedUrl) {
    return {
      ok: false as const,
      error: `Debe cargar ${label}`,
    };
  }

  if (process.env.NODE_ENV !== "production") {
    return { ok: true as const, url: normalizedUrl };
  }

  if (isS3StorageUrl(normalizedUrl)) {
    return { ok: true as const, url: normalizedUrl };
  }

  return {
    ok: false as const,
    error: `${label} debe quedar almacenado con la URL real de AWS S3 antes de continuar en producción`,
  };
}

export function resolveCommerceAttachmentAccess(rawUrl: string, requestUrl: string) {
  const normalizedUrl = normalizeUrl(rawUrl);

  if (isS3StorageUrl(normalizedUrl)) {
    return { kind: "s3" as const, url: normalizedUrl };
  }

  if (process.env.NODE_ENV !== "production") {
    if (normalizedUrl.startsWith("/")) {
      return {
        kind: "redirect" as const,
        url: new URL(normalizedUrl, requestUrl).toString(),
      };
    }

    try {
      return {
        kind: "redirect" as const,
        url: new URL(normalizedUrl).toString(),
      };
    } catch {
      return {
        kind: "redirect" as const,
        url: new URL(normalizedUrl, requestUrl).toString(),
      };
    }
  }

  return {
    kind: "blocked" as const,
    error: isMockStorageUrl(normalizedUrl)
      ? "El adjunto no tiene una URL real de AWS S3 en producción"
      : "El adjunto no cuenta con una URL válida de AWS S3 en producción",
  };
}
