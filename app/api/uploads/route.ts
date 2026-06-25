import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/auth-actions";
import { createS3PresignedUpload } from "@/lib/s3";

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
    return {
      name: error.name,
      message: error.message,
    };
  }

  return {
    name: "UnknownError",
    message: String(error),
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  const missingEnv = getMissingAwsEnv();
  if (missingEnv.length > 0) {
    const message = `Faltan variables de entorno requeridas: ${missingEnv.join(", ")}`;
    console.error("Error en /api/uploads (AWS env incompleta)", { missingEnv });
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

  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json()) as {
      folder?: string;
      fileName?: string;
      contentType?: string;
      size?: number;
    };
    const folder = body.folder?.trim();
    const fileName = body.fileName?.trim();
    const contentType = body.contentType?.trim();
    const size = typeof body.size === "number" ? body.size : NaN;

    if (!folder) {
      return NextResponse.json({ error: "Folder requerido" }, { status: 400 });
    }

    if (!fileName || !contentType || !Number.isFinite(size)) {
      return NextResponse.json({ error: "Metadatos del archivo requeridos" }, { status: 400 });
    }

    if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
      return NextResponse.json({ error: "Tipo de archivo no permitido" }, { status: 400 });
    }

    if (size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo excede el límite de 10MB" },
        { status: 400 },
      );
    }

    try {
      const result = await createS3PresignedUpload({
        folder,
        originalName: fileName,
        contentType,
      });

      return NextResponse.json(result);
    } catch (error) {
      const normalized = normalizeUnknownError(error);
      console.error("Error en /api/uploads (presign)", {
        error: normalized,
        folder,
        fileName,
        contentType,
        size,
      });
      return NextResponse.json(
        {
          error: "No se pudo generar la URL de carga",
          detail: normalized.message,
          code: "S3_PRESIGN_FAILED",
        },
        { status: 500 },
      );
    }
  } catch (error) {
    const normalized = normalizeUnknownError(error);
    console.error("Error en /api/uploads", normalized);
    return NextResponse.json(
      {
        error: "No se pudo procesar la solicitud de carga",
        detail: normalized.message,
        code: "UPLOADS_ENDPOINT_FAILED",
      },
      { status: 500 },
    );
  }
}

