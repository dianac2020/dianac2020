import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/auth-actions";
import { createS3ObjectKey, uploadBufferToS3 } from "@/lib/s3";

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
      return NextResponse.json(
        { error: "Tipo de archivo no permitido" },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "El archivo excede el límite de 10MB" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const key = createS3ObjectKey(folder, file.name);
    const result = await uploadBufferToS3({
      key,
      body: buffer,
      contentType: file.type,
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

