import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { downloadS3ObjectFromUrl } from "@/lib/s3";

export const runtime = "nodejs";

function buildContentDisposition(fileName: string) {
  return `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

function getFileNameFromUrl(url: string) {
  try {
    const parsed = new URL(url, "http://localhost");
    const lastSegment = parsed.pathname.split("/").filter(Boolean).at(-1);
    return lastSegment ? decodeURIComponent(lastSegment) : "contrato.pdf";
  } catch {
    return "contrato.pdf";
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ commerceId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("No autorizado", { status: 401 });
  }

  if (!["ADMIN", "GESTOR_FINANCIERO"].includes(user.role)) {
    return new Response("Acceso denegado", { status: 403 });
  }

  const { commerceId } = await params;
  const commerce = await prisma.commerce.findUnique({
    where: { id: commerceId },
    select: {
      id: true,
      contractUrl: true,
    },
  });

  if (!commerce?.contractUrl) {
    return new Response("Contrato no encontrado", { status: 404 });
  }

  if (commerce.contractUrl.startsWith("/")) {
    return Response.redirect(new URL(commerce.contractUrl, request.url), 302);
  }

  try {
    const s3Object = await downloadS3ObjectFromUrl(commerce.contractUrl);
    if (s3Object) {
      const fileName = getFileNameFromUrl(commerce.contractUrl);
      return new Response(new Uint8Array(s3Object.bytes), {
        status: 200,
        headers: {
          "Content-Type": s3Object.contentType,
          "Content-Disposition": buildContentDisposition(fileName),
          "Cache-Control": "private, no-store",
        },
      });
    }
  } catch {
    return new Response("No se pudo recuperar el contrato almacenado", { status: 502 });
  }

  return new Response("No se pudo recuperar el contrato almacenado", { status: 502 });
}
