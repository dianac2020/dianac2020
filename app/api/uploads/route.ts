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

export async function POST(request: Request): Promise<NextResponse> {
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
      return NextResponse.json(
        { error: "Tipo de archivo no permitido" },
        { status: 400 },
      );
    }

    if (size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo excede el límite de 10MB" },
        { status: 400 },
      );
    }

    const result = await createS3PresignedUpload({
      folder,
      originalName: fileName,
      contentType,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error en /api/uploads", error);
    return NextResponse.json(
      { error: "No se pudo cargar el archivo en S3" },
      { status: 500 },
    );
  }
}

