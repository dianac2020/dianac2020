import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "node:crypto";

function getRequiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} no está configurado`);
  }
  return value;
}

export function getS3Config() {
  const region = getRequiredEnv("AWS_REGION");
  const bucket = getRequiredEnv("AWS_S3_BUCKET_NAME");
  const accessKeyId = getRequiredEnv("AWS_ACCESS_KEY_ID");
  const secretAccessKey = getRequiredEnv("AWS_SECRET_ACCESS_KEY");
  const publicBaseUrl =
    process.env.AWS_S3_PUBLIC_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_S3_BUCKET_URL?.trim() ||
    `https://${bucket}.s3.${region}.amazonaws.com`;

  return {
    region,
    bucket,
    publicBaseUrl: publicBaseUrl.replace(/\/+$/, ""),
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  };
}

let s3Client: S3Client | null = null;

export function getS3Client() {
  if (!s3Client) {
    const { region, credentials } = getS3Config();
    s3Client = new S3Client({ region, credentials });
  }
  return s3Client;
}

export function buildS3ObjectUrl(key: string) {
  const { publicBaseUrl } = getS3Config();
  const encodedKey = key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${publicBaseUrl}/${encodedKey}`;
}

export function createS3ObjectKey(folder: string, originalName: string) {
  const normalizedFolder = folder.replace(/^\/+|\/+$/g, "");
  const safeName = originalName.replace(/[^\w.\-]+/g, "_");
  const suffix = crypto.randomUUID();
  return `${normalizedFolder}/${suffix}-${safeName}`;
}

export async function uploadBufferToS3({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Buffer;
  contentType: string;
}) {
  const client = getS3Client();
  const { bucket } = getS3Config();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      ServerSideEncryption: "AES256",
    }),
  );

  return {
    key,
    url: buildS3ObjectUrl(key),
  };
}

export async function createS3PresignedUpload({
  folder,
  originalName,
  contentType,
  expiresIn = 300,
}: {
  folder: string;
  originalName: string;
  contentType: string;
  expiresIn?: number;
}) {
  const client = getS3Client();
  const { bucket } = getS3Config();
  const key = createS3ObjectKey(folder, originalName);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    ServerSideEncryption: "AES256",
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });

  return {
    key,
    url: buildS3ObjectUrl(key),
    uploadUrl,
  };
}

export function getS3ObjectKeyFromUrl(url: string) {
  try {
    const parsed = new URL(url);
    const { publicBaseUrl, bucket, region } = getS3Config();
    const normalizedPath = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));

    if (parsed.href.startsWith(`${publicBaseUrl}/`)) {
      return normalizedPath;
    }

    const virtualHostedStyleHosts = new Set([
      `${bucket}.s3.${region}.amazonaws.com`,
      `${bucket}.s3.amazonaws.com`,
    ]);

    if (virtualHostedStyleHosts.has(parsed.hostname)) {
      return normalizedPath;
    }

    const pathStyleHosts = new Set([
      `s3.${region}.amazonaws.com`,
      "s3.amazonaws.com",
    ]);

    if (pathStyleHosts.has(parsed.hostname)) {
      const [bucketName, ...keySegments] = normalizedPath.split("/");
      if (bucketName === bucket && keySegments.length > 0) {
        return keySegments.join("/");
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function downloadS3ObjectFromUrl(url: string) {
  const key = getS3ObjectKeyFromUrl(url);
  if (!key) {
    return null;
  }

  const client = getS3Client();
  const { bucket } = getS3Config();
  const response = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  const bytes = response.Body ? await response.Body.transformToByteArray() : null;
  if (!bytes) {
    return null;
  }

  return {
    key,
    bytes,
    contentType: response.ContentType ?? "application/octet-stream",
  };
}

export async function createS3PresignedDownloadFromUrl(
  url: string,
  options?: {
    expiresIn?: number;
    responseContentDisposition?: string;
    responseContentType?: string;
  },
) {
  const key = getS3ObjectKeyFromUrl(url);
  if (!key) {
    return null;
  }

  const client = getS3Client();
  const { bucket } = getS3Config();
  const expiresIn = options?.expiresIn ?? 900;

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: options?.responseContentDisposition,
      ResponseContentType: options?.responseContentType,
    }),
    { expiresIn },
  );
}

