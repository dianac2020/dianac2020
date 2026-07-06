import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { buildAdvisorCommerceScopePrefix } from "@/lib/commerce-flow";
import { isAdvisorRole } from "@/lib/role-access";
import { downloadS3ObjectFromUrl } from "@/lib/s3";

export const runtime = "nodejs";

function buildContentDisposition(fileName: string) {
  return `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

function getFileNameFromUrl(url: string, fallbackType: string) {
  try {
    const parsed = new URL(url, "http://localhost");
    const lastSegment = parsed.pathname.split("/").filter(Boolean).at(-1);
    return lastSegment ? decodeURIComponent(lastSegment) : `${fallbackType.toLowerCase()}.pdf`;
  } catch {
    return `${fallbackType.toLowerCase()}.pdf`;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ attachmentId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("No autorizado", { status: 401 });
  }

  const { attachmentId } = await params;
  const attachment = await prisma.commerceAttachment.findUnique({
    where: { id: attachmentId },
    select: {
      id: true,
      type: true,
      url: true,
      commerceId: true,
      commerce: {
        select: {
          onboardingStep: true,
          status: true,
          avantiStatus: true,
        },
      },
    },
  });

  if (!attachment) {
    return new Response("Adjunto no encontrado", { status: 404 });
  }

  const canAccess =
    user.role === "ADMIN" ||
    user.role === "OFICIAL_CUMPLIMIENTO" ||
    (isAdvisorRole(user.role) &&
      attachment.url.includes(buildAdvisorCommerceScopePrefix(user.id)));

  const canAvantiAccess =
    user.role === "ALIADO_AVANTI" &&
    attachment.commerce?.onboardingStep === "FIELD_VALIDATION" &&
    attachment.commerce?.status === "PENDING" &&
    attachment.commerce?.avantiStatus === "PENDING";

  if (!canAccess && !canAvantiAccess) {
    return new Response("Acceso denegado", { status: 403 });
  }

  const s3Object = await downloadS3ObjectFromUrl(attachment.url);
  if (s3Object) {
    const fileName = getFileNameFromUrl(attachment.url, attachment.type);
    return new Response(new Uint8Array(s3Object.bytes), {
      status: 200,
      headers: {
        "Content-Type": s3Object.contentType,
        "Content-Disposition": buildContentDisposition(fileName),
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (attachment.url.startsWith("/")) {
    return Response.redirect(new URL(attachment.url, request.url), 302);
  }

  return Response.redirect(attachment.url, 302);
}
