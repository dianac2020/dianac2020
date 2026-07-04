import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/auth-actions";
import { createS3ObjectKey, uploadBufferToS3 } from "@/lib/s3";
import { saveMockUpload } from "@/lib/mock-upload-storage";

export const runtime = "nodejs";

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "application/pdf",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function getMissingAwsEnv() {
  const required = [
    "AWS_REGION",
    "AWS_S3_BUCKET_NAME",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
  ] as const;

  return required.filter((name) => !process.env[name]?.trim());
}

function normalizeUnknownError(error: unknown) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { name: "UnknownError", message: String(error) };
}

export async function POST(request: Request): Promise<NextResponse> {
  const missingEnv = getMissingAwsEnv();

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const formData = await request.formData();
    const folder = (formData.get("folder") as string | null)?.trim();
    const file = formData.get("file");

    if (!folder) {
      return NextResponse.json({ error: "Folder requerido" }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Archivo requerido" }, { status: 400 });
    }

    if (!ALLOWED_CONTENT_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Tipo de archivo no permitido" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({ error: "El archivo excede el límite de 10MB" }, { status: 400 });
    }

    if (missingEnv.length > 0) {
      if (process.env.NODE_ENV === "production") {
        const message = `Faltan variables de entorno requeridas: ${missingEnv.join(", ")}`;
        console.error("Error en /api/uploads/proxy (AWS env incompleta)", { missingEnv });
        return NextResponse.json(
          {
            error: "Configuración AWS incompleta",
            detail: message,
            missingEnv,
            code: "AWS_ENV_MISSING",
          },
          { status: 500 },
        );
      }

      const key = createS3ObjectKey(folder, file.name);
      const url = await saveMockUpload(file, key);

      return NextResponse.json({
        key,
        url,
        storage: "mock",
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = createS3ObjectKey(folder, file.name);
    const result = await uploadBufferToS3({
      key,
      body: buffer,
      contentType: file.type,
    });

    return NextResponse.json({
      key: result.key,
      url: result.url,
    });
  } catch (error) {
    const normalized = normalizeUnknownError(error);
    console.error("Error en /api/uploads/proxy", normalized);
    return NextResponse.json(
      {
        error: "No se pudo cargar el archivo en S3 (proxy)",
        detail: normalized.message,
        code: "S3_PROXY_UPLOAD_FAILED",
      },
      { status: 500 },
    );
  }
}

