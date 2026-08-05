import { getCurrentUser } from "@/app/auth-actions";
import { resolveCommerceAttachmentAccess } from "@/lib/commerce-attachment-url";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { buildCorresponsabilidadContractText } from "@/lib/contracts/corresponsabilidad-contract";
import { buildContractPdfDoc, buildDigitalSignatureCertificateSection } from "@/lib/contracts/contract-pdf";
import { getFinancialEntityLabel } from "@/lib/financial-entities";
import prisma from "@/lib/prisma";
import { createS3PresignedDownloadFromUrl } from "@/lib/s3";

export const runtime = "nodejs";

const CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL = "SIGNED_DIGITAL";
const DEFAULT_DIGITAL_SIGNED_CONTRACT_FILE_NAME = "Contrato_Firmado_Digitalmente.pdf";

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
  const requestUrl = new URL(request.url);
  const shouldDownload = requestUrl.searchParams.get("download") === "1";

  const commerce = await prisma.commerce.findUnique({
    where: { id: commerceId },
    select: {
      id: true,
      contractUrl: true,
      contractSignatureStatus: true,
      contractSignedAt: true,
      contractSignedIp: true,
      contractSignedFileName: true,
      businessName: true,
      nit: true,
      legalRep: true,
      legalRepresentative: true,
      businessLine: true,
      financialEntity: true,
      redescuentoPct: true,
    },
  });

  if (!commerce?.contractUrl) {
    return new Response("Contrato no encontrado", { status: 404 });
  }

  if (shouldDownload && commerce.contractSignatureStatus === CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL && commerce.contractSignedAt) {
    const signedAtLabel = new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(commerce.contractSignedAt));

    const tasaLabel = formatRedescuentoPercent(Number(commerce.redescuentoPct));
    const contractText = buildCorresponsabilidadContractText({
      nombre_comercio: commerce.businessName,
      nit_comercio: commerce.nit,
      representante_legal: commerce.legalRepresentative?.trim() || commerce.legalRep,
      actividad_economica: commerce.businessLine,
      entidad_financiera: getFinancialEntityLabel(commerce.financialEntity),
      tasa_redescuento: tasaLabel,
    });

    const certificateSection = buildDigitalSignatureCertificateSection({
      signedAtLabel,
      ipLabel: commerce.contractSignedIp?.trim() || "IP no disponible",
      methodLabel: "OTP Digital",
      businessName: commerce.businessName,
      nit: commerce.nit,
      legalRepresentative: commerce.legalRepresentative?.trim() || commerce.legalRep,
      redescuentoLabel: tasaLabel,
      legend: "Contrato firmado digitalmente vía OTP - Evidencia Electrónica Válida",
    });

    const doc = await buildContractPdfDoc(`${contractText}${certificateSection}`);
    const pdfBuffer = Buffer.from(doc.output("arraybuffer") as ArrayBuffer);
    const fileName = commerce.contractSignedFileName || DEFAULT_DIGITAL_SIGNED_CONTRACT_FILE_NAME;

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  }

  const access = resolveCommerceAttachmentAccess(commerce.contractUrl, request.url);
  if (access.kind === "blocked") {
    return new Response(access.error, { status: 404 });
  }

  if (access.kind === "redirect") {
    return Response.redirect(access.url, 302);
  }

  try {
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

    if (!shouldDownload) {
      return Response.redirect(signedUrl, 302);
    }

    const upstream = await fetch(signedUrl);
    if (!upstream.ok) {
      return new Response("No se pudo descargar el contrato desde AWS S3", {
        status: 502,
      });
    }

    const data = await upstream.arrayBuffer();

    return new Response(data, {
      status: 200,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/pdf",
        "Content-Disposition": contentDisposition,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("No se pudo generar una URL firmada para el contrato almacenado en AWS S3", {
      status: 502,
    });
  }
}
