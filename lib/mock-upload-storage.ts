import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const MOCK_UPLOADS_ROOT = path.join(process.cwd(), "storage", "mock-uploads");

function sanitizeSegment(segment: string) {
  return segment
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/\.+/g, ".")
    .replace(/\s{2,}/g, " ");
}

function buildSafeSegments(input: string) {
  return input
    .split("/")
    .map((segment) => sanitizeSegment(segment))
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

export function resolveMockUploadPath(slug: string[]) {
  const safeSegments = slug.map((segment) => sanitizeSegment(segment)).filter(Boolean);
  return path.join(MOCK_UPLOADS_ROOT, ...safeSegments);
}

export async function saveMockUpload(file: File, key?: string) {
  const keySegments = key ? buildSafeSegments(key) : [];
  const fileName = sanitizeSegment(file.name || "archivo");
  const targetDir = path.join(MOCK_UPLOADS_ROOT, ...keySegments);
  const targetPath = path.join(targetDir, fileName);

  await mkdir(targetDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(targetPath, buffer);

  const urlSegments = [...keySegments, fileName].map(encodeURIComponent).join("/");
  return `/mock-uploads/${urlSegments}`;
}

export async function readMockUpload(slug: string[]) {
  return readFile(resolveMockUploadPath(slug));
}

export function getMockUploadContentType(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();

  switch (ext) {
    case ".pdf":
      return "application/pdf";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    default:
      return "application/octet-stream";
  }
}
