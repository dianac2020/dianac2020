import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { downloadS3ObjectFromUrl } from "@/lib/s3";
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

    const s3Object = await downloadS3ObjectFromUrl(document.url);
    if (s3Object) {
      const fileName = document.fileName ?? "documento";
      return new Response(new Uint8Array(s3Object.bytes), {
        status: 200,
        headers: {
          "Content-Type": document.contentType ?? s3Object.contentType,
          "Content-Disposition": buildContentDisposition(fileName),
          "Cache-Control": "private, no-store",
        },
      });
    }

    try {
      return Response.redirect(new URL(url).toString(), 302);
    } catch {
      return Response.redirect(new URL(url, request.url).toString(), 302);
    }
  }

  return new Response("Documento no disponible", { status: 404 });
}
