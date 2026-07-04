import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { downloadS3ObjectFromUrl } from "@/lib/s3";

export const runtime = "nodejs";

function buildContentDisposition(fileName: string) {
  return `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function GET(
  _request: Request,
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
      url: true,
      fileName: true,
      contentType: true,
      content: true,
    },
  });

  if (!document) {
    return new Response("Documento no encontrado", { status: 404 });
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

    return Response.redirect(document.url, 302);
  }

  return new Response("Documento no disponible", { status: 404 });
}
