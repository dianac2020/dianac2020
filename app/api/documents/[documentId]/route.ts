import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { createS3PresignedDownloadFromUrl, getS3ObjectKeyFromUrl } from "@/lib/s3";
import {
  ADVISOR_DIRECTORY_ACTION_KEY,
  ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY,
} from "@/lib/advisor-module";

export const runtime = "nodejs";

function buildContentDisposition(fileName: string) {
  return `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("No autorizado", { status: 401 });
  }

  const { documentId } = await params;
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      userId: true,
      url: true,
      fileName: true,
      contentType: true,
      content: true,
    },
  });

  if (!document) {
    return new Response("Documento no encontrado", { status: 404 });
  }

  if (document.userId !== user.id && user.role !== "ADMIN") {
    const canViewByDelegation = await prisma.moduleRoleAccess.findFirst({
      where: {
        role: user.role,
        enabled: true,
        moduleKey: { in: [ADVISOR_DIRECTORY_ACTION_KEY, ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY] },
      },
      select: { id: true },
    });

    if (!canViewByDelegation) {
      return new Response("No autorizado", { status: 403 });
    }
  }

  if (document.content) {
    const fileName = document.fileName ?? "documento";
    return new Response(new Uint8Array(document.content), {
      status: 200,
      headers: {
        "Content-Type": document.contentType ?? "application/octet-stream",
        "Content-Disposition": buildContentDisposition(fileName),
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (document.url) {
    const url = document.url.trim();
    if (url.startsWith("/")) {
      return Response.redirect(new URL(url, request.url).toString(), 302);
    }

    if (getS3ObjectKeyFromUrl(url)) {
      const fileName = document.fileName ?? "documento";
      const signedUrl = await createS3PresignedDownloadFromUrl(url, {
        expiresIn: 1200,
        responseContentDisposition: buildContentDisposition(fileName),
        responseContentType: document.contentType ?? undefined,
      });

      if (!signedUrl) {
        return new Response("No se pudo generar una URL firmada para el documento", { status: 502 });
      }

      return Response.redirect(signedUrl, 302);
    }

    try {
      return Response.redirect(new URL(url).toString(), 302);
    } catch {
      return Response.redirect(new URL(url, request.url).toString(), 302);
    }
  }

  return new Response("Documento no disponible", { status: 404 });
}
