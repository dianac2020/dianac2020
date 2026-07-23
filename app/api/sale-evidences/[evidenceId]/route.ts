import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { createS3PresignedDownloadFromUrl, getS3ObjectKeyFromUrl } from "@/lib/s3";

export const runtime = "nodejs";

function buildContentDisposition(fileName: string) {
  return `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

function getFileNameFromUrl(url: string, fallback: string) {
  try {
    const parsed = new URL(url, "http://localhost");
    const lastSegment = parsed.pathname.split("/").filter(Boolean).at(-1);
    if (!lastSegment) return fallback;
    return decodeURIComponent(lastSegment);
  } catch {
    return fallback;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ evidenceId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("No autorizado", { status: 401 });
  }

  const { evidenceId } = await params;
  const evidence = await prisma.saleEvidence.findUnique({
    where: { id: evidenceId },
    select: {
      id: true,
      type: true,
      url: true,
      sale: {
        select: {
          commerceId: true,
        },
      },
    },
  });

  if (!evidence?.url) {
    return new Response("Evidencia no encontrada", { status: 404 });
  }

  const canAccess =
    user.role === "ADMIN" ||
    user.role === "OPERADOR" ||
    user.role === "GESTOR_FINANCIERO" ||
    (user.role === "COMERCIO" && user.commerceId && evidence.sale?.commerceId === user.commerceId);

  if (!canAccess) {
    return new Response("Acceso denegado", { status: 403 });
  }

  if (getS3ObjectKeyFromUrl(evidence.url)) {
    const fallbackName = evidence.type === "CLIENT_PHOTO" ? "cedula.jpg" : "evidencia.jpg";
    const fileName = getFileNameFromUrl(evidence.url, fallbackName);
    const signedUrl = await createS3PresignedDownloadFromUrl(evidence.url, {
      expiresIn: 1200,
      responseContentDisposition: buildContentDisposition(fileName),
    });

    if (!signedUrl) {
      return new Response("No se pudo generar una URL firmada para la evidencia", { status: 502 });
    }

    return Response.redirect(signedUrl, 302);
  }

  if (evidence.url.startsWith("/")) {
    return Response.redirect(new URL(evidence.url, request.url), 302);
  }

  return Response.redirect(evidence.url, 302);
}
