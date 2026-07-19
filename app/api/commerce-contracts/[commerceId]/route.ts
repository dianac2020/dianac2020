import { getCurrentUser } from "@/app/auth-actions";
import { resolveCommerceAttachmentAccess } from "@/lib/commerce-attachment-url";
import prisma from "@/lib/prisma";
import { createS3PresignedDownloadFromUrl } from "@/lib/s3";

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

  const access = resolveCommerceAttachmentAccess(commerce.contractUrl, request.url);
  if (access.kind === "blocked") {
    return new Response(access.error, { status: 404 });
  }

  if (access.kind === "redirect") {
    return Response.redirect(access.url, 302);
  }

  try {
    const requestUrl = new URL(request.url);
    const shouldDownload = requestUrl.searchParams.get("download") === "1";
    const fileName = getFileNameFromUrl(access.url);
    const contentDisposition = shouldDownload
      ? `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`
      : buildContentDisposition(fileName);

    const signedUrl = await createS3PresignedDownloadFromUrl(access.url, {
      expiresIn: 1200,
      responseContentDisposition: contentDisposition,
      responseContentType: "application/pdf",
    });

    if (!signedUrl) {
      return new Response("No se pudo generar una URL firmada para el contrato almacenado en AWS S3", {
        status: 502,
      });
    }

    return Response.redirect(signedUrl, 302);
  } catch {
    return new Response("No se pudo generar una URL firmada para el contrato almacenado en AWS S3", {
      status: 502,
    });
  }
}
