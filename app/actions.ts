'use server'

import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { hash } from "bcryptjs";
import { getCurrentUser } from "@/app/auth-actions";
import crypto from "node:crypto";
import type { AdvisorDirectoryItem, AdvisorPerformanceSummaryItem } from "@/lib/advisors";
import {
  ADVISOR_DIRECTORY_ACTION_KEY,
  ADVISOR_PERMISSION_ACTION_KEYS,
  ADVISOR_PERMISSION_ACTION_DEFINITIONS,
  ADVISOR_PERMISSION_ROLE_KEYS,
  ADVISOR_PERMISSION_ROLE_DEFINITIONS,
  type AdvisorPermissionActionKey,
  type AdvisorPermissionRoleKey,
  type AdvisorPermissionSelection,
} from "@/lib/advisor-module";
import {
  INTERNAL_USER_ROLES,
  OFFICIAL_INTERNAL_USER_EMAILS,
  isInternalUserRole,
  type InternalUserDirectoryItem,
} from "@/lib/internal-users";
import {
  ADVISOR_RADICATION_DOCUMENTS,
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  AVANTI_STATUS_APPROVED,
  AVANTI_STATUS_PENDING,
  AVANTI_STATUS_REJECTED,
  buildCommerceCode,
  COMMERCE_INITIAL_STATUS,
  COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED,
  COMMERCE_STAGE_COMPLETED,
  COMMERCE_STAGE_FIELD_VALIDATION,
  COMMERCE_STAGE_MANAGER_APPROVED,
  COMMERCE_STAGE_LEGAL_VALIDATION,
  COMMERCE_REDESCUENTO_OPTIONS,
  COMMERCE_STATUS_APPROVED,
  COMMERCE_STATUS_ACTIVE,
  COMMERCE_STATUS_CHANGES_REQUIRED,
  COMMERCE_STATUS_REJECTED,
  COMPLIANCE_DECISION_APPROVED,
  COMPLIANCE_DECISION_REJECTED,
  COMPLIANCE_REJECTION_SUBSANABLE,
  COMPLIANCE_REJECTION_TERMINAL,
  formatRedescuentoPercent,
  LEGACY_COMMERCE_DOCUMENT_TYPES,
  isValidCommerceRedescuento,
} from "@/lib/commerce-flow";
import {
  BANK_CERTIFICATION_ATTACHMENT_TYPE,
  COMMERCE_ACCOUNT_TYPE_OPTIONS,
  COMMERCE_BANK_OPTIONS,
} from "@/lib/commerce-banking";
import {
  DEFAULT_FINANCIAL_ENTITY,
  isValidFinancialEntity,
} from "@/lib/financial-entities";
import {
  ADVISOR_COMPATIBLE_ROLES,
  includesAllowedRole,
  isAdvisorRole,
} from "@/lib/role-access";
import { validateCommerceStorageUrl } from "@/lib/commerce-attachment-url";
import { uploadBufferToS3 } from "@/lib/s3";
import { resolveLocalSupportTicket, saveLocalSupportTicket } from "@/lib/support-ticket-storage";
import { advisorRegistrationSchema } from "@/lib/advisor-validation";
import {
  buildSaleOperationCode,
  getSaleOperationPrefixForBusinessLines,
} from "@/lib/sale-business-lines";
import { buildSaleReceiptEmailHtml } from "@/lib/sale-receipt-email";
import {
  type SaleSupportKey,
  validateSaleItems,
  validateSaleSupportPayload,
} from "@/lib/sale-radication";
import { buildCorresponsabilidadContractText } from "@/lib/contracts/corresponsabilidad-contract";
import { buildContractPdfDoc, buildDigitalSignatureCertificateSection } from "@/lib/contracts/contract-pdf";
import { getFinancialEntityLabel } from "@/lib/financial-entities";

type AdvisorPersonalDocumentKey = "ASESOR_CEDULA" | "ASESOR_HOJA_VIDA";

const ADVISOR_PERSONAL_DOCUMENTS: Array<{
  key: AdvisorPersonalDocumentKey;
  required: boolean;
}> = [
  { key: "ASESOR_CEDULA", required: true },
  { key: "ASESOR_HOJA_VIDA", required: false },
];

const CONTRACT_SIGNATURE_STATUS_NOT_SENT = "NOT_SENT";
const CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT = "PENDING_CLIENT_SIGNATURE";
const CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL = "SIGNED_DIGITAL";
const DIGITAL_SIGNED_CONTRACT_FILE_NAME = "Contrato_Firmado_Digitalmente.pdf";
const DIGITAL_SIGNED_CONTRACT_MOCK_URL = "/mock-files/contrato_demo.pdf";

function buildUserDocumentUrl(document: { id: string; url: string | null; content: Uint8Array | null }) {
  return document.content || document.url ? `/api/documents/${document.id}` : null;
}

function buildAdvisorPersonalDocumentPayload(formData: FormData, key: AdvisorPersonalDocumentKey) {
  const uploadedUrl = (formData.get(`advisorDoc_${key}_URL`) as string | null)?.trim();
  if (!uploadedUrl) return null;

  return {
    name: key,
    url: uploadedUrl,
    fileName: ((formData.get(`advisorDoc_${key}_FILE_NAME`) as string | null)?.trim() || null),
    contentType: ((formData.get(`advisorDoc_${key}_CONTENT_TYPE`) as string | null)?.trim() || null),
    content: null,
  };
}

async function requireUser(roles?: string[]) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "No autenticado" };
  if (roles && !includesAllowedRole(user.role, roles)) {
    return { ok: false as const, error: "No autorizado" };
  }
  return { ok: true as const, user };
}

function hashContractOtpCode(code: string) {
  return crypto.createHash("sha256").update(code).digest("hex");
}

function sanitizePdfText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\\()]/g, "\\$&")
    .replace(/[^\x20-\x7E]/g, "");
}

async function buildDigitallySignedContractPdfBuffer(input: {
  businessName: string;
  nit: string;
  legalRepresentative: string;
  businessLine: string;
  financialEntity: string;
  redescuentoPct: number;
  signedAt: Date;
  ipAddress: string;
}) {
  const signedAtLabel = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(input.signedAt);

  const tasaLabel = formatRedescuentoPercent(Number(input.redescuentoPct));
  const contractText = buildCorresponsabilidadContractText({
    nombre_comercio: input.businessName,
    nit_comercio: input.nit,
    representante_legal: input.legalRepresentative,
    actividad_economica: input.businessLine,
    entidad_financiera: getFinancialEntityLabel(input.financialEntity),
    tasa_redescuento: tasaLabel,
  });

  const certificateSection = buildDigitalSignatureCertificateSection({
    signedAtLabel,
    ipLabel: input.ipAddress || "IP no disponible",
    methodLabel: "OTP Digital",
    businessName: input.businessName,
    nit: input.nit,
    legalRepresentative: input.legalRepresentative,
    redescuentoLabel: tasaLabel,
    legend: "Contrato firmado digitalmente vía OTP - Evidencia Electrónica Válida",
  });

  const doc = await buildContractPdfDoc(`${contractText}${certificateSection}`);
  const buffer = doc.output("arraybuffer") as ArrayBuffer;
  return Buffer.from(buffer);
}

async function getRequestIpAddress() {
  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "IP no disponible";
  }

  const realIp = headerStore.get("x-real-ip");
  return realIp?.trim() || "IP no disponible";
}

function getMailingServiceConfig() {
  return {
    apiKey: process.env.RESEND_API_KEY?.trim() || "",
    from: process.env.RESEND_FROM_EMAIL?.trim() || "",
  };
}

function validateMailingServiceConfig() {
  const { apiKey, from } = getMailingServiceConfig();

  if (!apiKey || !from) {
    return {
      ok: false as const,
      error: "Servicio de correo no configurado: faltan RESEND_API_KEY o RESEND_FROM_EMAIL",
    };
  }

  const normalizedFrom = from.toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(normalizedFrom)) {
    return {
      ok: false as const,
      error: "Servicio de correo mal configurado: RESEND_FROM_EMAIL no es válido",
    };
  }

  if (process.env.NODE_ENV === "production" && normalizedFrom.endsWith("@resend.dev")) {
    return {
      ok: false as const,
      error:
        "Servicio de correo mal configurado: en producción RESEND_FROM_EMAIL no puede usar onboarding@resend.dev",
    };
  }

  return {
    ok: true as const,
    config: {
      apiKey,
      from,
    },
  };
}

function normalizeMailText(value: string | null | undefined, fallback: string) {
  const normalizedValue = typeof value === "string" ? value.trim() : "";
  return normalizedValue || fallback;
}

function normalizeMailNumber(value: number | null | undefined, fallback = 0) {
  return Number.isFinite(value) ? Number(value) : fallback;
}

export async function updateCommerceAdvisorOwner(input: {
  commerceId: string;
  advisorOwnerId: string;
}) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) {
    return { success: false as const, error: auth.error };
  }

  const commerceId = input.commerceId.trim();
  const advisorOwnerId = input.advisorOwnerId.trim();

  if (!commerceId) {
    return { success: false as const, error: "Comercio inválido" };
  }

  if (!advisorOwnerId) {
    return { success: false as const, error: "Debe seleccionar un asesor responsable" };
  }

  const advisor = await prisma.user.findUnique({
    where: {
      id: advisorOwnerId,
    },
    select: {
      id: true,
      role: true,
      active: true,
      codigoAsesor: true,
      email: true,
      name: true,
    },
  });

  if (!advisor || !advisor.active || !isAdvisorRole(advisor.role)) {
    return { success: false as const, error: "Asesor seleccionado no es válido o está inactivo" };
  }

  await prisma.commerce.update({
    where: {
      id: commerceId,
    },
    data: {
      advisorOwnerId: advisor.id,
    },
  });

  revalidatePath("/commerces");
  revalidatePath("/approvals");
  revalidatePath("/tracking");
  revalidatePath("/overview");

  return { success: true as const };
}

function waitForMailRetry(delayMs: number) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function buildNormalizedSaleReceiptItems(
  input: Array<{
    businessLine: string;
    description: string;
    reference: string | null;
    itemIdentifier: string | null;
    itemIdentifierLabel: string | null;
    quantity: number;
    unitValue: number;
    totalValue: number;
  }>,
  fallback: {
    serial: string | null;
    saleTotal: number;
  },
) {
  if (input.length === 0) {
    return [
      {
        itemNumber: 1,
        businessLine: "Venta registrada",
        description: "Producto registrado",
        reference: "No aplica",
        identifier: normalizeMailText(fallback.serial, "No aplica"),
        identifierLabel: fallback.serial?.trim() ? "Serial" : "Identificador",
        quantity: 1,
        unitValue: normalizeMailNumber(fallback.saleTotal),
        totalValue: normalizeMailNumber(fallback.saleTotal),
      },
    ];
  }

  return input.map((item, index) => {
    const quantity = Math.max(1, normalizeMailNumber(item.quantity, 1));
    const unitValue = normalizeMailNumber(item.unitValue);
    const computedTotalValue = quantity * unitValue;
    const providedTotalValue = normalizeMailNumber(item.totalValue);

    return {
      itemNumber: index + 1,
      description: normalizeMailText(item.description, "Producto sin descripción"),
      businessLine: normalizeMailText(item.businessLine, "General"),
      reference: normalizeMailText(item.reference, "No aplica"),
      identifier: normalizeMailText(item.itemIdentifier, "No aplica"),
      identifierLabel: normalizeMailText(item.itemIdentifierLabel, "Serial"),
      quantity,
      unitValue,
      totalValue: computedTotalValue > 0 ? computedTotalValue : providedTotalValue,
    };
  });
}

async function sendEmailViaResend(input: { to: string; subject: string; html: string }) {
  const configValidation = validateMailingServiceConfig();
  if (!configValidation.ok) {
    const currentConfig = getMailingServiceConfig();
    console.error("Configuración inválida del servicio de correo", {
      to: input.to,
      error: configValidation.error,
      hasApiKey: Boolean(currentConfig.apiKey),
      from: currentConfig.from || null,
    });
    return configValidation;
  }

  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      console.info("Enviando constancia electrónica por Resend", {
        to: input.to,
        from: configValidation.config.from,
        subject: input.subject,
        htmlLength: input.html.length,
        attempt,
        maxAttempts,
      });

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${configValidation.config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: configValidation.config.from,
          to: input.to,
          subject: input.subject,
          html: input.html,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const responseBody = await response.text().catch(() => "");

      if (!response.ok) {
        const isTestingDomainRestriction =
          response.status === 403 &&
          (responseBody.includes("testing emails to your own email address") ||
            responseBody.includes("verify a domain"));
        const isRetriableStatus =
          response.status === 408 || response.status === 409 || response.status === 425 ||
          response.status === 429 || response.status >= 500;

        console.error("Error enviando correo (Resend)", {
          to: input.to,
          from: configValidation.config.from,
          status: response.status,
          body: responseBody,
          isTestingDomainRestriction,
          attempt,
          maxAttempts,
        });

        if (isRetriableStatus && attempt < maxAttempts) {
          await waitForMailRetry(attempt * 1000);
          continue;
        }

        return {
          ok: false as const,
          error: isTestingDomainRestriction
            ? "Resend está en modo de prueba: verifique un dominio propio y configure RESEND_FROM_EMAIL con ese dominio"
            : "No se pudo enviar el correo",
        };
      }

      let resendResponseId: string | null = null;
      if (responseBody) {
        try {
          const parsedBody = JSON.parse(responseBody) as { id?: string };
          resendResponseId = typeof parsedBody.id === "string" ? parsedBody.id : null;
        } catch {
          resendResponseId = null;
        }
      }

      console.info("Correo enviado por Resend", {
        to: input.to,
        resendId: resendResponseId,
        attempt,
      });

      return { ok: true as const };
    } catch (error) {
      console.error("Error enviando correo (Resend)", {
        to: input.to,
        error,
        attempt,
        maxAttempts,
      });

      if (attempt < maxAttempts) {
        await waitForMailRetry(attempt * 1000);
        continue;
      }

      return { ok: false as const, error: "No se pudo enviar el correo" };
    }
  }

  return { ok: false as const, error: "No se pudo enviar el correo" };
}

function getAppBaseUrl() {
  const explicitBaseUrl =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (explicitBaseUrl) {
    return explicitBaseUrl.replace(/\/+$/, "");
  }

  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim()}`;
  }

  return "http://localhost:3000";
}

function getEmailLogoUrl() {
  const explicitLogoUrl = process.env.EMAIL_LOGO_URL?.trim();
  if (explicitLogoUrl) {
    return explicitLogoUrl;
  }

  return new URL("/Logo_Real.png", getAppBaseUrl()).toString();
}

function isPrismaUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function getPrismaUniqueConstraintTargets(error: unknown) {
  if (typeof error !== "object" || error === null || !("meta" in error)) {
    return [];
  }

  const meta = (error as { meta?: unknown }).meta as { target?: unknown } | undefined;
  if (!meta?.target) {
    return [];
  }

  if (Array.isArray(meta.target)) {
    return meta.target.map((value) => String(value));
  }

  if (typeof meta.target === "string") {
    return [meta.target];
  }

  return [];
}

class SaleIdempotencyConflictError extends Error {
  constructor() {
    super("DUPLICATE_SALE");
  }
}

function buildSaleIdempotencyKey(input: {
  commerceId: string;
  clientId: string;
  saleValue: number;
  now: Date;
}) {
  const bucket = Math.floor(input.now.getTime() / 60000);
  const raw = `${input.commerceId}|${input.clientId}|${input.saleValue}|${bucket}`;
  return crypto.createHash("sha256").update(raw).digest("hex");
}

async function buildNextSaleOperationCode(
  tx: Prisma.TransactionClient,
  businessLines: string[],
) {
  const prefix = getSaleOperationPrefixForBusinessLines(businessLines);
  if (!prefix) {
    throw new Error("La línea de negocio no es válida para generar el ID de la operación");
  }

  const codePrefix = `${prefix}-`;
  const lastSale = await tx.sale.findFirst({
    where: {
      operationCode: {
        startsWith: codePrefix,
      },
    },
    orderBy: {
      operationCode: "desc",
    },
    select: {
      operationCode: true,
    },
  });

  const lastSequence = lastSale?.operationCode
    ? Number(lastSale.operationCode.split("-")[1] ?? "0")
    : 0;

  return buildSaleOperationCode(prefix, lastSequence + 1);
}

async function sendSaleReceiptEmail(input: {
  to: string;
  operationCode: string;
  operationDate: string;
  saleTotal: number;
  installments: number;
  serial: string | null;
  financialEntityLabel: string;
  commerce: {
    businessName: string;
    nit: string;
    city: string | null;
    department: string | null;
  };
  client: {
    fullName: string;
    cc: string;
    phone: string | null;
    email: string;
    address: string | null;
    city: string | null;
    department: string | null;
  };
  items: Array<{
    businessLine: string;
    description: string;
    reference: string | null;
    itemIdentifier: string | null;
    itemIdentifierLabel: string | null;
    quantity: number;
    unitValue: number;
    totalValue: number;
  }>;
}) {
  const logoUrl = getEmailLogoUrl();
  const normalizedItems = buildNormalizedSaleReceiptItems(input.items, {
    serial: input.serial,
    saleTotal: input.saleTotal,
  });

  console.info("Preparando constancia electrónica para la venta", {
    operationCode: input.operationCode,
    to: input.to,
    financialEntityLabel: input.financialEntityLabel,
    itemCount: normalizedItems.length,
    items: normalizedItems.map((item) => ({
      itemNumber: item.itemNumber,
      businessLine: item.businessLine,
      description: item.description,
      quantity: item.quantity,
    })),
  });

  let html: string;

  try {
    html = buildSaleReceiptEmailHtml({
      operationDate: input.operationDate,
      operationCode: input.operationCode,
      logoUrl,
      financialEntityLabel: input.financialEntityLabel,
      commerce: input.commerce,
      client: {
        fullName: input.client.fullName,
        documentNumber: input.client.cc,
        phone: input.client.phone,
        email: input.client.email,
        address: input.client.address,
        city: input.client.city,
        department: input.client.department,
      },
      sale: {
        installments: input.installments,
        totalValue: input.saleTotal,
      },
      items: normalizedItems,
    });
  } catch (error) {
    console.error("No se pudo construir la plantilla HTML de la constancia electrónica", {
      operationCode: input.operationCode,
      to: input.to,
      financialEntityLabel: input.financialEntityLabel,
      itemCount: normalizedItems.length,
      error,
    });
    return;
  }

  const result = await sendEmailViaResend({
    to: input.to,
    subject: `Mototool | Constancia electrónica ${input.operationCode}`,
    html,
  });

  if (!result.ok) {
    console.error("No se pudo enviar la constancia electrónica de la venta", {
      operationCode: input.operationCode,
      to: input.to,
      itemCount: normalizedItems.length,
      error: result.error,
    });
  }
}

async function triggerSaleReceiptEmail(input: Parameters<typeof sendSaleReceiptEmail>[0]) {
  await sendSaleReceiptEmail(input);
}

function canManageAdvisorDirectory(user: { role: string; canCreateAdvisors: boolean }) {
  return user.role === "ADMIN" || (isAdvisorRole(user.role) && user.canCreateAdvisors === true);
}

export async function submitSupportTicket(formData: FormData) {
  const auth = await requireUser();
  if (!auth.ok) {
    return { success: false as const, error: auth.error };
  }

  const type = (formData.get("type") as string | null)?.trim();
  const subject = (formData.get("subject") as string | null)?.trim();
  const description = (formData.get("description") as string | null)?.trim();
  const allowedTypes = ["TECNICA", "DOCUMENTACION_S3", "DATOS_COMERCIO"] as const;

  if (!type || !subject || !description) {
    return {
      success: false as const,
      error: "Debe seleccionar el tipo de falla y completar el asunto y la descripción",
    };
  }

  if (!allowedTypes.includes(type as (typeof allowedTypes)[number])) {
    return { success: false as const, error: "El tipo de falla seleccionado no es válido" };
  }

  if (subject.length < 5) {
    return { success: false as const, error: "El asunto debe tener al menos 5 caracteres" };
  }

  if (description.length < 15) {
    return {
      success: false as const,
      error: "La descripción debe explicar mejor la falla o el ajuste solicitado",
    };
  }

  try {
    if (process.env.NODE_ENV === "production") {
      await prisma.ticket.create({
        data: {
          userId: auth.user.id,
          type,
          subject,
          description,
        },
      });
    } else {
      await saveLocalSupportTicket({
        userId: auth.user.id,
        type,
        subject,
        description,
        user: {
          name: auth.user.name,
          email: auth.user.email,
          role: auth.user.role,
        },
      });
    }
    revalidatePath("/help");
    revalidatePath("/admin/tickets");
    return { success: true as const };
  } catch (error) {
    console.error("Error creando ticket de soporte", error);
    return { success: false as const, error: "No se pudo registrar el ticket de soporte" };
  }
}

export async function resolveTicket(ticketId: string) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) {
    return { success: false as const, error: auth.error };
  }

  try {
    if (process.env.NODE_ENV === "production") {
      await prisma.ticket.update({
        where: { id: ticketId },
        data: { status: "RESOLVED" },
      });
    } else {
      await resolveLocalSupportTicket(ticketId);
    }

    revalidatePath("/admin/tickets");
    revalidatePath("/help");
    return { success: true as const };
  } catch (error) {
    console.error("Error resolviendo ticket", error);
    return { success: false as const, error: "No se pudo actualizar el ticket" };
  }
}

type CommerceAttachmentInput = {
  type: string;
  url: string;
};

const DEFAULT_COMMERCE_REDESCUENTO = COMMERCE_REDESCUENTO_OPTIONS[0]?.value ?? "0.01";
const COMPLIANCE_APPROVAL_ATTACHMENT_TYPE = "COMPLIANCE_APPROVAL_COMMUNICADO";
const COMPLIANCE_REJECTION_ATTACHMENT_TYPE = "COMPLIANCE_REJECTION_COMMUNICADO";
const COMMERCE_ATTACHMENT_LABELS = new Map<string, string>([
  ...ADVISOR_RADICATION_DOCUMENTS.map((document) => [document.key, document.label] as const),
  ...ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => [document.key, document.label] as const),
  [BANK_CERTIFICATION_ATTACHMENT_TYPE, "Certificacion bancaria"],
]);

function buildComplianceAttachmentUrl(url: string, label: string) {
  const validation = validateCommerceStorageUrl(url.trim(), label);
  if (!validation.ok) {
    return { success: false as const, error: validation.error };
  }

  return {
    success: true as const,
    url: validation.url,
  };
}

function buildCommerceAttachments(formData: FormData) {
  const advisorRadicationAttachments = ADVISOR_RADICATION_DOCUMENTS.map((document) => ({
    type: document.key,
    url: (formData.get(`${document.key}_URL`) as string | null)?.trim() ?? "",
  }));
  const hasAdvisorRadicationPayload = advisorRadicationAttachments.some((attachment) => attachment.url);

  if (advisorRadicationAttachments.every((attachment) => attachment.url)) {
    const bankCertificationUrl =
      (formData.get(`${BANK_CERTIFICATION_ATTACHMENT_TYPE}_URL`) as string | null)?.trim() ?? "";
    if (!bankCertificationUrl) {
      return {
        success: false as const,
        error: "Debe cargar la certificacion bancaria en formato PDF",
      };
    }

    const optionalAdvisorAttachments = ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => ({
      type: document.key,
      url: (formData.get(`${document.key}_URL`) as string | null)?.trim() ?? "",
    })).filter((attachment) => attachment.url);

    const validatedAttachments: CommerceAttachmentInput[] = [];
    for (const attachment of [
      ...advisorRadicationAttachments,
      ...optionalAdvisorAttachments,
      { type: BANK_CERTIFICATION_ATTACHMENT_TYPE, url: bankCertificationUrl },
    ]) {
      const validation = validateCommerceStorageUrl(
        attachment.url,
        COMMERCE_ATTACHMENT_LABELS.get(attachment.type)?.toLowerCase() || "el documento del comercio",
      );
      if (!validation.ok) {
        return { success: false as const, error: validation.error };
      }

      validatedAttachments.push({
        type: attachment.type,
        url: validation.url,
      });
    }

    return {
      success: true as const,
      attachments: validatedAttachments,
    };
  }

  const attachments: CommerceAttachmentInput[] = [];

  for (const type of LEGACY_COMMERCE_DOCUMENT_TYPES) {
    const url = (formData.get(`${type}_URL`) as string | null)?.trim();
    if (!url) {
      return {
        success: false as const,
        error: hasAdvisorRadicationPayload
          ? "Debe cargar Camara de Comercio, RUT, Declaracion Juramentada, Autorizacion de Consulta, Cedula del Representante Legal y Estados Financieros"
          : "Debe cargar RUT, Cámara de Comercio y Estados Financieros",
      };
    }

    const validation = validateCommerceStorageUrl(
      url,
      COMMERCE_ATTACHMENT_LABELS.get(type)?.toLowerCase() || "el documento del comercio",
    );
    if (!validation.ok) {
      return { success: false as const, error: validation.error };
    }

    attachments.push({ type, url: validation.url });
  }

  const facadePhotoUrl = (formData.get("FACADE_PHOTO_URL") as string | null)?.trim();
  if (facadePhotoUrl) {
    const validation = validateCommerceStorageUrl(
      facadePhotoUrl,
      COMMERCE_ATTACHMENT_LABELS.get("FACADE_PHOTO")?.toLowerCase() || "la foto de fachada",
    );
    if (!validation.ok) {
      return { success: false as const, error: validation.error };
    }

    attachments.push({ type: "FACADE_PHOTO", url: validation.url });
  }

  return { success: true as const, attachments };
}

async function ensureCommercePortalUserTx(
  tx: Prisma.TransactionClient,
  input: { commerceId: string; email: string; businessName: string },
) {
  const email = input.email.trim().toLowerCase();
  const commerceId = input.commerceId.trim();
  const businessName = input.businessName.trim();
  if (!email || !commerceId || !businessName) {
    throw new Error("No fue posible crear el usuario del comercio: faltan datos obligatorios");
  }

  const defaultPassword =
    process.env.COMMERCE_DEFAULT_PASSWORD ||
    process.env.INTERNAL_USERS_DEFAULT_PASSWORD ||
    "Appmototool2026!";
  const passwordHash = await hash(defaultPassword, 10);

  const existingUser = await tx.user.findUnique({
    where: {
      email,
    },
    select: {
      id: true,
      role: true,
      password: true,
      commerceId: true,
    },
  });

  if (!existingUser) {
    await tx.user.create({
      data: {
        email,
        name: businessName,
        password: passwordHash,
        role: "COMERCIO",
        commerceId,
        active: true,
        canCreateAdvisors: false,
      },
      select: { id: true },
    });
    return;
  }

  if (existingUser.role !== "COMERCIO") {
    throw new Error("El correo operativo ya está registrado para un usuario interno. Use otro correo para el comercio.");
  }

  const shouldUpdatePassword = !existingUser.password?.trim();
  const shouldUpdateCommerceId = existingUser.commerceId !== commerceId;

  if (!shouldUpdatePassword && !shouldUpdateCommerceId) {
    return;
  }

  await tx.user.update({
    where: {
      id: existingUser.id,
    },
    data: {
      ...(shouldUpdatePassword ? { password: passwordHash } : null),
      ...(shouldUpdateCommerceId ? { commerceId } : null),
      active: true,
      name: businessName,
    },
    select: { id: true },
  });
}

export async function createCommerce(formData: FormData) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "ASESOR_COMERCIAL"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const nit = (formData.get("nit") as string | null)?.trim();
  const businessName = (formData.get("businessName") as string | null)?.trim();
  const city = (formData.get("city") as string | null)?.trim();
  const department = (formData.get("department") as string | null)?.trim();
  const legalRep =
    (formData.get("legalRepresentative") as string | null)?.trim() ||
    (formData.get("legalRep") as string | null)?.trim();
  const legalRepEmail = (formData.get("legalRepEmail") as string | null)?.trim().toLowerCase();
  const businessLine = (formData.get("businessLine") as string | null)?.trim();
  const productToSell = (formData.get("productToSell") as string | null)?.trim();
  const redescuentoPctRaw = (formData.get("redescuentoPct") as string | null)?.trim() || DEFAULT_COMMERCE_REDESCUENTO;
  const advisorCode = (formData.get("advisorCode") as string | null)?.trim();
  const rawFinancialEntity = (formData.get("financialEntity") as string | null)?.trim();
  const financialEntityCandidate = rawFinancialEntity || DEFAULT_FINANCIAL_ENTITY;
  const bankName = (formData.get("bankName") as string | null)?.trim();
  const bankAccountNumber = (formData.get("bankAccountNumber") as string | null)?.trim();
  const bankAccountType = (formData.get("bankAccountType") as string | null)?.trim().toUpperCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const numericBankAccountPattern = /^\d+$/;

  if (
    !nit ||
    !businessName ||
    !city ||
    !department ||
    !businessLine ||
    !redescuentoPctRaw ||
    !legalRepEmail ||
    !bankName ||
    !bankAccountNumber ||
    !bankAccountType
  ) {
    return { success: false, error: "Todos los campos son requeridos" };
  }

  if (!emailPattern.test(legalRepEmail)) {
    return { success: false, error: "Debe registrar un correo electrónico válido para el representante legal" };
  }

  if (!COMMERCE_BANK_OPTIONS.includes(bankName as (typeof COMMERCE_BANK_OPTIONS)[number])) {
    return { success: false, error: "Debe seleccionar una entidad bancaria válida" };
  }

  if (!numericBankAccountPattern.test(bankAccountNumber)) {
    return { success: false, error: "El numero de cuenta solo puede contener digitos" };
  }

  if (!COMMERCE_ACCOUNT_TYPE_OPTIONS.some((option) => option.value === bankAccountType)) {
    return { success: false, error: "Debe seleccionar un tipo de cuenta válido" };
  }

  if (!financialEntityCandidate) {
    return { success: false, error: "Debe seleccionar una entidad financiera válida" };
  }

  if (financialEntityCandidate.length > 80) {
    return { success: false, error: "El nombre de la entidad financiera no puede superar 80 caracteres" };
  }

  const normalizedFinancialEntity = isValidFinancialEntity(financialEntityCandidate.toUpperCase())
    ? financialEntityCandidate.toUpperCase()
    : financialEntityCandidate;

  if (isAdvisorRole(auth.user.role) && !advisorCode) {
    return { success: false, error: "El codigo de asesor es obligatorio para radicar el comercio" };
  }

  if (!productToSell) {
    return { success: false, error: "El producto a vender es obligatorio para la radicacion" };
  }

  const normalizedAdvisorCode = advisorCode?.trim() ?? "";
  const selectedAdvisorOwner = normalizedAdvisorCode
    ? await prisma.user.findFirst({
        where: {
          codigoAsesor: normalizedAdvisorCode,
          role: { in: [...ADVISOR_COMPATIBLE_ROLES] },
          active: true,
        },
        select: {
          id: true,
          codigoAsesor: true,
        },
      })
    : null;

  if (isAdvisorRole(auth.user.role)) {
    if (!selectedAdvisorOwner) {
      return { success: false, error: "El codigo de asesor no es válido o no se encuentra activo" };
    }

    if (auth.user.codigoAsesor && auth.user.codigoAsesor !== selectedAdvisorOwner.codigoAsesor) {
      return {
        success: false,
        error: "Solo puede radicar comercios con su propio codigo de asesor",
      };
    }
  } else if (normalizedAdvisorCode && !selectedAdvisorOwner) {
    return { success: false, error: "El codigo de asesor no es válido o no se encuentra activo" };
  }

  const redescuentoPct = Number(redescuentoPctRaw);
  if (!Number.isFinite(redescuentoPct) || !isValidCommerceRedescuento(redescuentoPct)) {
    return { success: false, error: "Seleccione un porcentaje de redescuento válido entre 1% y 10%" };
  }

  const attachmentsResult = buildCommerceAttachments(formData);
  if (!attachmentsResult.success) {
    return { success: false, error: attachmentsResult.error };
  }

  try {
    const commerce = await prisma.$transaction(async (tx) => {
      const created = await tx.commerce.create({
        data: {
          advisorOwnerId: isAdvisorRole(auth.user.role) ? auth.user.id : (selectedAdvisorOwner?.id ?? null),
          nit,
          businessName,
          city,
          department,
          legalRep: legalRep || "Pendiente por validar",
          legalRepresentative: legalRep || null,
          legalRepEmail,
          businessLine: productToSell ? `${businessLine} | Producto: ${productToSell}` : businessLine,
          financialEntity: normalizedFinancialEntity,
          bankName,
          bankAccountNumber,
          bankAccountType,
          redescuentoPct,
          status: COMMERCE_INITIAL_STATUS,
          onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
          complianceDecision: null,
          complianceReviewedById: null,
          complianceReviewedAt: null,
          rejectionReason: null,
          rejectedAt: null,
          contractUrl: null,
          activatedById: null,
          activatedAt: null,
          avantiVerifiedLocal: false,
          avantiVerifiedRep: false,
          avantiVerifiedExperience: false,
          avantiNotes: null,
          avantiStatus: AVANTI_STATUS_PENDING,
          attachments: {
            create: attachmentsResult.attachments.map((attachment) => ({
              type: attachment.type,
              url: attachment.url,
            })),
          },
        },
        select: { id: true, attachments: { select: { id: true } } },
      });

      await ensureCommercePortalUserTx(tx, {
        commerceId: created.id,
        email: legalRepEmail,
        businessName,
      });

      return created;
    });
    revalidatePath("/commerces");
    revalidatePath("/tracking");
    revalidatePath("/approvals");
    revalidatePath("/overview");
    return {
      success: true,
      commerceId: commerce.id,
      docsCount: commerce.attachments.length,
    };
  } catch {
    return { success: false, error: "Error al crear comercio. Verifique el NIT (único)." };
  }
}

export async function uploadCommerceDocs(commerceId: string, formData: FormData) {
  const auth = await requireUser(["ADMIN", "OPERADOR", ...ADVISOR_COMPATIBLE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };
  const attachmentsResult = buildCommerceAttachments(formData);
  const advisorCorrectionNote = (formData.get("advisorCorrectionNote") as string | null)?.trim() ?? "";
  if (!attachmentsResult.success) {
    return { success: false, error: attachmentsResult.error };
  }

  try {
    const commerce = await prisma.commerce.findUnique({
      where: { id: commerceId },
      select: {
        id: true,
        advisorOwnerId: true,
        status: true,
        onboardingStep: true,
        rejectionReason: true,
        rejectedAt: true,
      },
    });

    if (!commerce) {
      return { success: false, error: "El comercio no existe o ya no está disponible" };
    }

    if (isAdvisorRole(auth.user.role)) {
      if (commerce.advisorOwnerId !== auth.user.id) {
        return { success: false, error: "Solo el asesor dueño del expediente puede corregir esta radicación" };
      }

      if (
        commerce.status !== COMMERCE_STATUS_CHANGES_REQUIRED ||
        commerce.onboardingStep !== COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED
      ) {
        return {
          success: false,
          error: "Este expediente no está habilitado para corrección documental en este momento",
        };
      }
    }

    const isCorrectionResubmission =
      commerce.status === COMMERCE_STATUS_CHANGES_REQUIRED &&
      commerce.onboardingStep === COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED;

    if (isCorrectionResubmission && advisorCorrectionNote.length < 10) {
      return {
        success: false,
        error: "Debe registrar una observación clara de la corrección antes de reenviar el expediente",
      };
    }

    await prisma.$transaction([
      prisma.commerceAttachment.deleteMany({
        where: {
          commerceId,
          type: {
            in: [
              ...attachmentsResult.attachments.map((attachment) => attachment.type),
              COMPLIANCE_APPROVAL_ATTACHMENT_TYPE,
              COMPLIANCE_REJECTION_ATTACHMENT_TYPE,
            ],
          },
        },
      }),
      prisma.commerceAttachment.createMany({
        data: attachmentsResult.attachments.map((attachment) => ({
          commerceId,
          type: attachment.type,
          url: attachment.url,
        })),
      }),
      prisma.commerce.update({
        where: { id: commerceId },
        data: {
          onboardingStep: COMMERCE_STAGE_LEGAL_VALIDATION,
          status: COMMERCE_INITIAL_STATUS,
          complianceDecision: null,
          complianceReviewedById: null,
          complianceReviewedAt: null,
          rejectionReason: isCorrectionResubmission ? commerce.rejectionReason : null,
          rejectedAt: isCorrectionResubmission ? commerce.rejectedAt : null,
          contractUrl: null,
          activatedById: null,
          activatedAt: null,
          avantiVerifiedLocal: false,
          avantiVerifiedRep: false,
          avantiVerifiedExperience: false,
          avantiNotes: null,
          advisorCorrectionNote: isCorrectionResubmission ? advisorCorrectionNote : null,
          avantiStatus: AVANTI_STATUS_PENDING,
        },
      }),
    ]);
    revalidatePath("/commerces");
    revalidatePath("/tracking");
    revalidatePath("/approvals");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al cargar documentos" };
  }
}

export async function updateCommerceRedescuento(commerceId: string, redescuentoPctRaw: string) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "GESTOR_FINANCIERO"]);
  if (!auth.ok) return { success: false as const, error: auth.error };

  const redescuentoPct = Number(redescuentoPctRaw);
  if (!Number.isFinite(redescuentoPct) || !isValidCommerceRedescuento(redescuentoPct)) {
    return { success: false as const, error: "Seleccione un porcentaje de redescuento válido entre 1% y 10%" };
  }

  try {
    await prisma.commerce.update({
      where: { id: commerceId },
      data: {
        redescuentoPct,
      },
    });

    revalidatePath("/commerces");
    revalidatePath("/overview");
    revalidatePath("/approvals");
    revalidatePath("/contracts");
    revalidatePath("/admin/avanti");
    return { success: true as const };
  } catch {
    return { success: false as const, error: "No se pudo actualizar el redescuento del comercio" };
  }
}

export async function complianceApproveCommerce(input: {
  commerceId: string;
  signedDocumentUrl: string;
  observation: string;
}) {
  const auth = await requireUser(["OFICIAL_CUMPLIMIENTO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const commerceId = input.commerceId.trim();
  const observation = input.observation.trim();
  const signedDocument = buildComplianceAttachmentUrl(
    input.signedDocumentUrl,
    "el comunicado firmado de aprobación",
  );

  if (!commerceId) {
    return { success: false, error: "Debe seleccionar un comercio válido" };
  }

  if (observation.length < 10) {
    return { success: false, error: "Debe registrar una observación clara antes de aprobar" };
  }

  if (!signedDocument.success) {
    return { success: false, error: signedDocument.error };
  }

  try {
    await prisma.$transaction([
      prisma.commerceAttachment.deleteMany({
        where: {
          commerceId,
          type: {
            in: [COMPLIANCE_APPROVAL_ATTACHMENT_TYPE, COMPLIANCE_REJECTION_ATTACHMENT_TYPE],
          },
        },
      }),
      prisma.commerceAttachment.create({
        data: {
          commerceId,
          type: COMPLIANCE_APPROVAL_ATTACHMENT_TYPE,
          url: signedDocument.url,
        },
      }),
      prisma.commerce.update({
        where: { id: commerceId },
        data: {
          onboardingStep: COMMERCE_STAGE_FIELD_VALIDATION,
          status: COMMERCE_INITIAL_STATUS,
          complianceDecision: COMPLIANCE_DECISION_APPROVED,
          complianceReviewedById: auth.user.id,
          complianceReviewedAt: new Date(),
          rejectionReason: null,
          rejectedAt: null,
          avantiVerifiedLocal: false,
          avantiVerifiedRep: false,
          avantiVerifiedExperience: false,
          avantiNotes: null,
          avantiStatus: AVANTI_STATUS_PENDING,
        },
      }),
    ]);
    revalidatePath("/approvals");
    revalidatePath("/tracking");
    revalidatePath("/avanti/dashboard");
    revalidatePath("/commerces");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al aprobar (cumplimiento)" };
  }
}

export async function managerApproveCommerce(commerceId: string) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.commerce.update({
      where: { id: commerceId },
      data: {
        onboardingStep: COMMERCE_STAGE_MANAGER_APPROVED,
        status: COMMERCE_INITIAL_STATUS,
        avantiStatus: AVANTI_STATUS_APPROVED,
      },
    });
    revalidatePath("/admin/avanti");
    revalidatePath("/contracts");
    revalidatePath("/commerces");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al aprobar la validacion del supervisor de contrato" };
  }
}

export async function rejectCommerce(input: {
  commerceId: string;
  rejectionReason: string;
  rejectionType: string;
  signedDocumentUrl: string;
}) {
  const auth = await requireUser(["OFICIAL_CUMPLIMIENTO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const commerceId = input.commerceId.trim();
  const normalizedReason = input.rejectionReason.trim();
  const normalizedRejectionType = input.rejectionType.trim();
  const signedDocument = buildComplianceAttachmentUrl(
    input.signedDocumentUrl,
    "el comunicado firmado de rechazo",
  );

  if (!commerceId) {
    return { success: false, error: "Debe seleccionar un comercio válido" };
  }

  if (normalizedReason.length < 10) {
    return { success: false, error: "Debe registrar un motivo de rechazo claro y detallado" };
  }

  if (
    normalizedRejectionType !== COMPLIANCE_REJECTION_SUBSANABLE &&
    normalizedRejectionType !== COMPLIANCE_REJECTION_TERMINAL
  ) {
    return { success: false, error: "Debe seleccionar un tipo de rechazo válido" };
  }

  if (!signedDocument.success) {
    return { success: false, error: signedDocument.error };
  }

  const isSubsanable = normalizedRejectionType === COMPLIANCE_REJECTION_SUBSANABLE;

  try {
    await prisma.$transaction([
      prisma.commerceAttachment.deleteMany({
        where: {
          commerceId,
          type: {
            in: [COMPLIANCE_APPROVAL_ATTACHMENT_TYPE, COMPLIANCE_REJECTION_ATTACHMENT_TYPE],
          },
        },
      }),
      prisma.commerceAttachment.create({
        data: {
          commerceId,
          type: COMPLIANCE_REJECTION_ATTACHMENT_TYPE,
          url: signedDocument.url,
        },
      }),
      prisma.commerce.update({
        where: { id: commerceId },
        data: {
          status: isSubsanable ? COMMERCE_STATUS_CHANGES_REQUIRED : COMMERCE_STATUS_REJECTED,
          onboardingStep: isSubsanable
            ? COMMERCE_STAGE_LEGAL_CORRECTION_REQUIRED
            : COMMERCE_STAGE_LEGAL_VALIDATION,
          complianceDecision: COMPLIANCE_DECISION_REJECTED,
          complianceReviewedById: auth.user.id,
          complianceReviewedAt: new Date(),
          rejectionReason: normalizedReason,
          rejectedAt: new Date(),
          avantiVerifiedLocal: false,
          avantiVerifiedRep: false,
          avantiVerifiedExperience: false,
          avantiNotes: null,
          avantiStatus: AVANTI_STATUS_PENDING,
        },
      }),
    ]);
    revalidatePath("/approvals");
    revalidatePath("/commerces");
    revalidatePath("/tracking");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al rechazar comercio" };
  }
}

export async function submitAvantiVisit(input: {
  commerceId: string;
  decision: "APPROVED" | "REJECTED";
  verifiedLocal: boolean;
  verifiedRep: boolean;
  verifiedAllowedActivity: boolean;
  notes?: string | null;
}) {
  const auth = await requireUser(["ALIADO_AVANTI", "ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const commerceId = input.commerceId.trim();
  const notes = input.notes?.trim() || null;

  if (!commerceId) {
    return { success: false, error: "Debe seleccionar un comercio para registrar la visita" };
  }

  if (
    input.decision === AVANTI_STATUS_APPROVED &&
    (!input.verifiedLocal || !input.verifiedRep || !input.verifiedAllowedActivity)
  ) {
    return {
      success: false,
      error: "Para aprobar debe validar local, capacidad operativa adecuada y actividad autorizada para financiar por el canon",
    };
  }

  if (input.decision === AVANTI_STATUS_REJECTED && !notes) {
    return {
      success: false,
      error: "Debe registrar las observaciones de la visita para rechazar el comercio",
    };
  }

  try {
    const result = await prisma.commerce.updateMany({
      where: {
        id: commerceId,
        status: COMMERCE_INITIAL_STATUS,
        onboardingStep: COMMERCE_STAGE_FIELD_VALIDATION,
        avantiStatus: AVANTI_STATUS_PENDING,
      },
      data: {
        avantiVerifiedLocal: input.verifiedLocal,
        avantiVerifiedRep: input.verifiedRep,
        avantiVerifiedExperience: input.verifiedAllowedActivity,
        avantiNotes: notes,
        avantiStatus: input.decision,
        onboardingStep:
          input.decision === AVANTI_STATUS_APPROVED
            ? COMMERCE_STAGE_MANAGER_APPROVED
            : COMMERCE_STAGE_FIELD_VALIDATION,
        status:
          input.decision === AVANTI_STATUS_APPROVED
            ? COMMERCE_STATUS_APPROVED
            : COMMERCE_STATUS_REJECTED,
        rejectedAt: input.decision === AVANTI_STATUS_REJECTED ? new Date() : null,
      },
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "El comercio ya no está disponible para registrar la visita o cambió de estado",
      };
    }

    revalidatePath("/avanti/dashboard");
    revalidatePath("/admin/avanti");
    revalidatePath("/contracts");
    revalidatePath("/overview");
    revalidatePath("/commerces");
    revalidatePath("/tracking");

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo registrar la validación del supervisor de contrato",
    };
  }
}

export async function createSale(formData: FormData) {
  const auth = await requireUser(["ADMIN", "COMERCIO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const commerceIdFromForm = (formData.get("commerceId") as string | null)?.trim();
  const commerceId = auth.user.role === "COMERCIO" ? auth.user.commerceId : commerceIdFromForm;
  if (!commerceId) return { success: false, error: "No se encontró el comercio" };

  const clientCc = (formData.get("clientCc") as string | null)?.trim();
  const clientName = (formData.get("clientName") as string | null)?.trim();
  const clientAddress = (formData.get("clientAddress") as string | null)?.trim();
  const clientCity = (formData.get("clientCity") as string | null)?.trim();
  const clientDepartment = (formData.get("clientDepartment") as string | null)?.trim();
  const clientPhone = (formData.get("clientPhone") as string | null)?.trim();
  const clientEmail = (formData.get("clientEmail") as string | null)?.trim().toLowerCase();
  const contractAccount = (formData.get("contractAccount") as string | null)?.trim();
  const financialEntityRaw = (formData.get("financialEntity") as string | null)?.trim() ?? "";
  const itemsRaw = (formData.get("itemsJson") as string | null)?.trim();
  const supportDocumentsRaw = (formData.get("supportDocumentsJson") as string | null)?.trim();
  const productId = (formData.get("productId") as string | null)?.trim() || null;
  const saleValueRaw = (formData.get("saleValue") as string | null)?.trim();
  const installmentsRaw = (formData.get("installments") as string | null)?.trim();
  const serial = (formData.get("serial") as string | null)?.trim() || null;

  const clientPhotoUrl = (formData.get("clientPhotoUrl") as string | null)?.trim();
  const deliveryPhotoUrl = (formData.get("deliveryPhotoUrl") as string | null)?.trim();
  const clientPhoto = formData.get("clientPhoto") as File | null;
  const deliveryPhoto = formData.get("deliveryPhoto") as File | null;
  const gpsLatRaw = (formData.get("gpsLat") as string | null)?.trim();
  const gpsLongRaw = (formData.get("gpsLong") as string | null)?.trim();
  const gpsAccuracyRaw = (formData.get("gpsAccuracy") as string | null)?.trim();

  if (
    !clientCc ||
    !clientName ||
    !clientAddress ||
    !clientCity ||
    !clientDepartment ||
    !clientPhone ||
    !clientEmail ||
    !contractAccount ||
    !installmentsRaw
  ) {
    return { success: false, error: "Complete los campos requeridos" };
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(clientEmail)) {
    return { success: false, error: "El correo electrónico del cliente no es válido" };
  }

  const clientPhotoFinalUrl = clientPhotoUrl || (clientPhoto?.name ? `/mock-files/${clientPhoto.name}` : "");
  const deliveryPhotoFinalUrl = deliveryPhotoUrl || (deliveryPhoto?.name ? `/mock-files/${deliveryPhoto.name}` : "");

  const gpsLatCandidate = gpsLatRaw ? Number(gpsLatRaw) : null;
  const gpsLongCandidate = gpsLongRaw ? Number(gpsLongRaw) : null;
  const gpsAccuracyCandidate = gpsAccuracyRaw ? Number(gpsAccuracyRaw) : null;
  const gpsLat = gpsLatCandidate != null && Number.isFinite(gpsLatCandidate) ? gpsLatCandidate : null;
  const gpsLong = gpsLongCandidate != null && Number.isFinite(gpsLongCandidate) ? gpsLongCandidate : null;
  const gpsAccuracy =
    gpsAccuracyCandidate != null && Number.isFinite(gpsAccuracyCandidate) ? gpsAccuracyCandidate : null;

  const installments = Number(installmentsRaw);
  if (!Number.isInteger(installments) || installments <= 0) return { success: false, error: "Cuotas inválidas" };

  type SaleItemInput = {
    businessLine: string;
    description: string;
    reference?: string | null;
    itemIdentifier?: string | null;
    itemIdentifierLabel?: string | null;
    quantity: number;
    unitValue: number;
  };

  let parsedItems: SaleItemInput[] = [];
  if (itemsRaw) {
    try {
      const candidate = JSON.parse(itemsRaw);
      if (Array.isArray(candidate)) {
        parsedItems = candidate
          .map((item) => ({
            businessLine: typeof item?.businessLine === "string" ? item.businessLine.trim() : "",
            description: typeof item?.description === "string" ? item.description.trim() : "",
            reference: typeof item?.reference === "string" ? item.reference.trim() : null,
            itemIdentifier: typeof item?.itemIdentifier === "string" ? item.itemIdentifier.trim() : null,
            itemIdentifierLabel:
              typeof item?.itemIdentifierLabel === "string" ? item.itemIdentifierLabel.trim() : null,
            quantity: Number(item?.quantity),
            unitValue: Number(item?.unitValue),
          }))
          .filter(
            (item) =>
              item.businessLine ||
              item.description ||
              item.reference ||
              item.itemIdentifier ||
              item.quantity ||
              item.unitValue,
          );
      }
    } catch {
      return { success: false, error: "La estructura de productos de la venta es inválida" };
    }
  }

  if (parsedItems.length === 0) {
    if (!saleValueRaw || !productId) {
      return { success: false, error: "Debe registrar al menos un producto o ítem de venta" };
    }
    const legacySaleValue = Number(saleValueRaw);
    if (!Number.isFinite(legacySaleValue) || legacySaleValue <= 0) {
      return { success: false, error: "Valor de venta inválido" };
    }
    parsedItems = [
      {
        businessLine: "Producto registrado",
        description: serial ? `Producto legacy | Serial: ${serial}` : "Producto legacy",
        reference: null,
        itemIdentifier: serial,
        itemIdentifierLabel: serial ? "Serial" : null,
        quantity: 1,
        unitValue: legacySaleValue,
      },
    ];
  }

  const validatedItems = validateSaleItems(
    parsedItems.map((item) => ({
      businessLine: item.businessLine,
      description: item.description,
      reference: item.reference ?? null,
      itemIdentifier: item.itemIdentifier ?? null,
      quantity: Math.trunc(item.quantity),
      unitValue: item.unitValue,
    })),
  );
  if (!validatedItems.success) {
    return { success: false, error: validatedItems.error };
  }

  const normalizedItems = validatedItems.items;
  const saleValue = normalizedItems.reduce((sum, item) => sum + item.totalValue, 0);
  if (!Number.isFinite(saleValue) || saleValue <= 0) {
    return { success: false, error: "El valor total de la venta es inválido" };
  }

  let parsedSupportUrls:
    | Partial<Record<SaleSupportKey, string | string[] | null | undefined>>
    | {
        global?: Partial<Record<SaleSupportKey, string | string[] | null | undefined>>;
        items?: Array<{
          itemIndex: number;
          supportUrls?: Partial<Record<SaleSupportKey, string | string[] | null | undefined>>;
        }>;
      } = {};
  if (supportDocumentsRaw) {
    try {
      const candidate = JSON.parse(supportDocumentsRaw);
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        parsedSupportUrls = candidate as typeof parsedSupportUrls;
      }
    } catch {
      return { success: false, error: "La estructura de soportes de la venta es inválida" };
    }
  } else {
    parsedSupportUrls = {
      clientDocument: clientPhotoFinalUrl || null,
      deliveryPhoto: deliveryPhotoFinalUrl || null,
    };
  }

  const supportValidation = validateSaleSupportPayload({
    items: normalizedItems,
    supportUrls: parsedSupportUrls,
  });
  if (!supportValidation.success) {
    return { success: false, error: supportValidation.error };
  }


  try {
    let product = null;
    if (productId) {
      product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) return { success: false, error: "Producto inválido" };
      if (product.requiresSerial && !serial) return { success: false, error: "El producto requiere serial" };
    }

    const requiresGpsEvidence = supportValidation.evidences.some((evidence) => evidence.requiresGps);
    if (requiresGpsEvidence && (gpsLat == null || gpsLong == null)) {
      return {
        success: false,
        error: "Debe capturar la geolocalización de la entrega para registrar la venta",
      };
    }

    const commerce = await prisma.commerce.findUnique({
      where: { id: commerceId },
      select: {
        businessName: true,
        nit: true,
        city: true,
        department: true,
        advisorOwnerId: true,
        financialEntity: true,
      },
    });

    if (!commerce) {
      return { success: false, error: "No se encontró el comercio asociado a la venta" };
    }

    if (!commerce.advisorOwnerId) {
      return {
        success: false,
        error:
          "El comercio no tiene un asesor comercial asignado. Solicite al administrador asignar un asesor antes de radicar ventas.",
      };
    }

    const financialEntityCandidate = (commerce.financialEntity || DEFAULT_FINANCIAL_ENTITY).trim();
    if (!financialEntityCandidate) {
      return { success: false, error: "No fue posible resolver una entidad financiera para esta venta" };
    }

    if (financialEntityCandidate.length > 80) {
      return { success: false, error: "El nombre de la entidad financiera no puede superar 80 caracteres" };
    }

    const upperFinancialEntityCandidate = financialEntityCandidate.toUpperCase();
    const resolvedFinancialEntity = isValidFinancialEntity(upperFinancialEntityCandidate)
      ? upperFinancialEntityCandidate
      : financialEntityCandidate;

    const client = await prisma.client.upsert({
      where: { cc: clientCc },
      update: {
        fullName: clientName,
        address: clientAddress,
        city: clientCity,
        department: clientDepartment,
        phone: clientPhone,
        email: clientEmail,
        contractAccount,
      },
      create: {
        cc: clientCc,
        fullName: clientName,
        address: clientAddress,
        city: clientCity,
        department: clientDepartment,
        phone: clientPhone,
        email: clientEmail,
        contractAccount,
      },
    });

    const resolvedSerial =
      normalizedItems.length === 1 ? normalizedItems[0]?.itemIdentifier ?? serial ?? null : null;
    const requestTimestamp = new Date();
    const idempotencyThreshold = new Date(requestTimestamp.getTime() - 60000);
    const idempotencyKey = buildSaleIdempotencyKey({
      commerceId,
      clientId: client.id,
      saleValue,
      now: requestTimestamp,
    });
    let createdSale:
      | {
          id: string;
          operationCode: string | null;
          createdAt: Date;
        }
      | null = null;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        createdSale = await prisma.$transaction(async (tx) => {
          const existingSale = await tx.sale.findFirst({
            where: {
              commerceId,
              clientId: client.id,
              saleValue,
              createdAt: {
                gte: idempotencyThreshold,
              },
            },
            select: {
              id: true,
            },
          });

          if (existingSale) {
            throw new SaleIdempotencyConflictError();
          }

          const operationCode = await buildNextSaleOperationCode(
            tx,
            normalizedItems.map((item) => item.businessLine),
          );

          return tx.sale.create({
            data: {
              operationCode,
              idempotencyKey,
              commerceId,
              financialEntity: resolvedFinancialEntity,
              clientId: client.id,
              advisorOwnerId: commerce.advisorOwnerId,
              productId: product?.id ?? null,
              saleValue,
              installments,
              serial: resolvedSerial,
              paymentStatus: "PENDIENTE_RADICACION",
              lineItems: {
                create: normalizedItems.map((item) => ({
                  businessLine: item.businessLine,
                  description: item.description,
                  reference: item.reference,
                  itemIdentifier: item.itemIdentifier,
                  itemIdentifierLabel: item.itemIdentifierLabel,
                  quantity: item.quantity,
                  unitValue: item.unitValue,
                  totalValue: item.totalValue,
                })),
              },
              evidences: {
                create: supportValidation.evidences.map((evidence) => ({
                  type: evidence.evidenceType,
                  url: evidence.url,
                  gpsLat: evidence.requiresGps ? gpsLat : null,
                  gpsLong: evidence.requiresGps ? gpsLong : null,
                  gpsAccuracy: evidence.requiresGps ? gpsAccuracy : null,
                })),
              },
              operationalEvents: {
                create: {
                  fromStatus: null,
                  toStatus: "PENDIENTE_RADICACION",
                  action: "FILED",
                  comment: "Venta radicada por el comercio.",
                  performedByUserId: auth.user.id,
                  performedByRole: auth.user.role,
                },
              },
            },
            select: {
              id: true,
              operationCode: true,
              createdAt: true,
            },
          });
        });
        break;
      } catch (error) {
        const targets = getPrismaUniqueConstraintTargets(error);
        if (targets.includes("idempotencyKey")) {
          throw new SaleIdempotencyConflictError();
        }

        if (attempt < 2 && isPrismaUniqueConstraintError(error)) {
          continue;
        }
        throw error;
      }
    }

    if (!createdSale?.operationCode) {
      throw new Error("No se pudo generar el ID inteligente de la operación");
    }
    await triggerSaleReceiptEmail({
      to: clientEmail,
      operationCode: createdSale.operationCode,
      operationDate: createdSale.createdAt.toISOString(),
      saleTotal: saleValue,
      installments,
      serial: resolvedSerial,
      financialEntityLabel: getFinancialEntityLabel(resolvedFinancialEntity),
      commerce: {
        businessName: commerce.businessName,
        nit: commerce.nit,
        city: commerce.city,
        department: commerce.department,
      },
      client: {
        fullName: client.fullName,
        cc: client.cc,
        phone: client.phone,
        email: clientEmail,
        address: client.address,
        city: client.city,
        department: client.department,
      },
      items: normalizedItems,
    });

    revalidatePath("/sales");
    revalidatePath("/my-sales");
    revalidatePath("/overview");
    revalidatePath("/dashboard");
    return { success: true, operationCode: createdSale.operationCode };
  } catch (error) {
    if (error instanceof SaleIdempotencyConflictError) {
      return {
        success: false,
        error:
          "Ya existe una venta idéntica radicada hace menos de 60 segundos. Espere un momento y verifique el historial antes de intentar de nuevo.",
        status: 409,
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Error al registrar venta",
    };
  }
}

export async function updateSaleOperationalState(input: {
  saleId: string;
  paymentStatus: string;
  paymentScheduledDate: string | null;
  paymentPaidDate: string | null;
  comment?: string | null;
  actionType?: string | null;
}) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "GESTOR_FINANCIERO"]);
  if (!auth.ok) return { success: false as const, error: auth.error };

  const saleId = input.saleId.trim();
  const paymentStatus = input.paymentStatus.trim();
  const paymentScheduledDate = input.paymentScheduledDate?.trim() || null;
  const paymentPaidDate = input.paymentPaidDate?.trim() || null;
  const comment = input.comment?.trim() || null;
  const actionType = input.actionType?.trim() || "STATUS_CHANGE";

  if (!saleId || !paymentStatus) {
    return { success: false as const, error: "Debe indicar la venta y el estado operativo" };
  }

  const allowedStatuses = [
    "Pendiente radicación",
    "Radicado",
    "En validación",
    "Soportes observados",
    "Pendiente liquidación distribuidor",
    "Pendiente liquidación",
    "Pendiente pago distribuidor",
    "Por pagar a comercio",
    "Pagado a comercio",
    "Pagado",
    "Bloqueado",
  ];

  if (!allowedStatuses.includes(paymentStatus)) {
    return { success: false as const, error: "El estado operativo no es válido" };
  }

  const requiresAuditComment = actionType === "FORCE_STATUS_CHANGE" || actionType === "UNLOCK";
  if (requiresAuditComment && !comment) {
    return { success: false as const, error: "Debe registrar un comentario de auditoría" };
  }

  if (requiresAuditComment && auth.user.role !== "ADMIN") {
    return { success: false as const, error: "Solo el administrador puede ejecutar esta acción" };
  }

  let parsedScheduledDate: Date | null = null;
  if (paymentScheduledDate) {
    const candidate = new Date(`${paymentScheduledDate}T00:00:00`);
    if (Number.isNaN(candidate.getTime())) {
      return { success: false as const, error: "La fecha programada no es válida" };
    }
    parsedScheduledDate = candidate;
  }

  let parsedPaidDate: Date | null = null;
  if (paymentPaidDate) {
    const candidate = new Date(`${paymentPaidDate}T00:00:00`);
    if (Number.isNaN(candidate.getTime())) {
      return { success: false as const, error: "La fecha de pago no es válida" };
    }
    parsedPaidDate = candidate;
  }

  try {
    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      select: {
        paymentStatus: true,
      },
    });

    if (!sale) {
      return { success: false as const, error: "La venta no existe o no está disponible" };
    }

    await prisma.$transaction(async (tx) => {
      await tx.sale.update({
        where: { id: saleId },
        data: {
          paymentStatus,
          paymentScheduledAt: parsedScheduledDate,
          paymentPaidAt: parsedPaidDate,
        },
      });

      await tx.saleOperationalEvent.create({
        data: {
          saleId,
          fromStatus: sale.paymentStatus,
          toStatus: paymentStatus,
          action: actionType,
          comment,
          performedByUserId: auth.user.id,
          performedByRole: auth.user.role,
        },
      });
    });

    revalidatePath("/sales");
    return { success: true as const };
  } catch {
    return { success: false as const, error: "No se pudo actualizar el estado operativo de la venta" };
  }
}

export async function createUser(formData: FormData) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const email = (formData.get("email") as string | null)?.trim().toLowerCase() ?? "";
  const password = (formData.get("password") as string | null)?.trim() ?? "";
  const role = (formData.get("role") as string | null)?.trim() ?? "";

  if (!name || !email || !password || !role) {
    return { success: false, error: "Todos los campos son requeridos" };
  }

  if (!isInternalUserRole(role)) {
    return { success: false, error: "El rol seleccionado no está permitido" };
  }

  try {
    const hashedPassword = await hash(password, 10);
    await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        canCreateAdvisors: false,
      },
    });
    revalidatePath("/users");
    return { success: true };
  } catch {
    return { success: false, error: "Error al crear usuario. Verifique si el correo ya existe." };
  }
}

function mapInternalUser(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  canCreateAdvisors: boolean;
}): InternalUserDirectoryItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: isInternalUserRole(user.role) ? user.role : "ADMIN",
    active: user.active,
    canCreateAdvisors: user.canCreateAdvisors,
  };
}

export async function getInternalUsers() {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error, users: [] as InternalUserDirectoryItem[] };

  try {
    const users = await prisma.user.findMany({
      where: {
        role: { in: [...INTERNAL_USER_ROLES] },
      },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        canCreateAdvisors: true,
      },
    });

    const rolePriority: Record<string, number> = {
      ADMIN: 0,
      OPERADOR: 1,
      ASESOR_COMERCIAL: 2,
      ALIADO_AVANTI: 3,
      OFICIAL_CUMPLIMIENTO: 4,
      GESTOR_FINANCIERO: 5,
    };

    const sorted = users
      .map(mapInternalUser)
      .sort((a, b) => {
        const roleScoreA = rolePriority[a.role] ?? 99;
        const roleScoreB = rolePriority[b.role] ?? 99;
        if (roleScoreA !== roleScoreB) return roleScoreA - roleScoreB;
        return a.name.localeCompare(b.name, "es", { sensitivity: "base" });
      });

    return {
      success: true,
      users: sorted,
    };
  } catch {
    return {
      success: false,
      error: "No se pudo consultar el directorio de usuarios internos",
      users: [] as InternalUserDirectoryItem[],
    };
  }
}

export async function updateInternalUser(formData: FormData) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const userId = (formData.get("userId") as string | null)?.trim() ?? "";
  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const email = (formData.get("email") as string | null)?.trim().toLowerCase() ?? "";
  const role = (formData.get("role") as string | null)?.trim() ?? "";

  if (!userId || !name || !email || !role) {
    return { success: false, error: "Todos los campos son requeridos" };
  }

  if (!isInternalUserRole(role)) {
    return { success: false, error: "El rol seleccionado no está permitido" };
  }

  try {
    const existingUser = await prisma.user.findFirst({
      where: { id: userId, role: { in: [...INTERNAL_USER_ROLES] } },
      select: { id: true },
    });

    if (!existingUser) {
      return { success: false, error: "Usuario interno no encontrado" };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        name,
        email,
        role,
      },
    });

    revalidatePath("/users");
    return { success: true };
  } catch {
    return { success: false, error: "No se pudo actualizar el usuario" };
  }
}

export async function toggleInternalUserStatus(userId: string) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const user = await prisma.user.findFirst({
      where: { id: userId, role: { in: [...INTERNAL_USER_ROLES] } },
      select: { id: true, active: true, name: true, email: true },
    });

    if (!user) {
      return { success: false, error: "Usuario interno no encontrado" };
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { active: !user.active },
      select: { active: true },
    });

    revalidatePath("/users");
    return {
      success: true,
      userId: user.id,
      name: user.name,
      email: user.email,
      active: updated.active,
    };
  } catch {
    return { success: false, error: "No se pudo actualizar el estado del usuario" };
  }
}

async function generateCodigoAsesor() {
  const advisors = await prisma.user.findMany({
    where: {
      codigoAsesor: {
        startsWith: "ASE-",
      },
    },
    select: { codigoAsesor: true },
  });

  let maxSequence = 0;
  for (const advisor of advisors) {
    const code = advisor.codigoAsesor?.trim();
    if (!code) continue;
    const match = /^ASE-(\d{5})$/.exec(code);
    if (!match) continue;
    const value = Number(match[1]);
    if (Number.isFinite(value) && value > maxSequence) {
      maxSequence = value;
    }
  }

  const nextSequence = maxSequence + 1;
  return `ASE-${String(nextSequence).padStart(5, "0")}`;
}

async function readAdvisorPermissionSelections(): Promise<AdvisorPermissionSelection[]> {
  try {
    const configured = await prisma.moduleRoleAccess.findMany({
      where: {
        moduleKey: { in: [...ADVISOR_PERMISSION_ACTION_KEYS] },
        role: { in: [...ADVISOR_PERMISSION_ROLE_KEYS] },
        enabled: true,
      },
      select: { role: true, moduleKey: true },
    });

    return ADVISOR_PERMISSION_ROLE_DEFINITIONS.map((permission) => ({
      ...permission,
      enabledActionKeys: configured
        .filter((entry) => entry.role === permission.role)
        .map((entry) => entry.moduleKey as AdvisorPermissionActionKey),
    }));
  } catch {
    return ADVISOR_PERMISSION_ROLE_DEFINITIONS.map((permission) => ({
      ...permission,
      enabledActionKeys: [],
    }));
  }
}

export async function sendCommerceContractForSignature(input: { commerceId: string }) {
  const auth = await requireUser(["GESTOR_FINANCIERO", "ADMIN"]);
  if (!auth.ok) return { success: false as const, error: auth.error };

  const commerceId = input.commerceId.trim();
  if (!commerceId) {
    return { success: false as const, error: "Debe seleccionar un comercio válido" };
  }

  try {
    const commerce = await prisma.commerce.findUnique({
      where: { id: commerceId },
      select: {
        id: true,
        businessName: true,
        legalRepEmail: true,
        user: {
          select: {
            email: true,
          },
        },
        status: true,
        onboardingStep: true,
        avantiStatus: true,
      },
    });

    if (!commerce) {
      return { success: false as const, error: "No se encontró el comercio seleccionado" };
    }

    if (commerce.status === COMMERCE_STATUS_REJECTED) {
      return { success: false as const, error: "El comercio está rechazado y no puede enviarse a firma" };
    }

    if (commerce.onboardingStep !== COMMERCE_STAGE_MANAGER_APPROVED || commerce.avantiStatus !== AVANTI_STATUS_APPROVED) {
      return { success: false as const, error: "El comercio aún no está listo para la firma del contrato" };
    }

    const recipientEmail = commerce.legalRepEmail?.trim() || commerce.user?.email?.trim() || null;
    if (!recipientEmail) {
      return { success: false as const, error: "El comercio no tiene correo del representante legal registrado" };
    }

    const linkToken = crypto.randomUUID();
    await prisma.commerce.update({
      where: { id: commerceId },
      data: {
        contractSignatureStatus: CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT,
        contractSignatureLinkToken: linkToken,
        contractSignatureOtpHash: null,
        contractSignatureOtpExpiresAt: null,
        contractSignatureEmailSentAt: new Date(),
        contractSignedAt: null,
        contractSignedIp: null,
        contractTermsAcceptedAt: null,
        contractSignedFileName: DIGITAL_SIGNED_CONTRACT_FILE_NAME,
      },
    });

    revalidatePath("/contracts");
    revalidatePath(`/contract-sign/${linkToken}`);

    const signingPath = `/contract-sign/${linkToken}`;
    const absoluteSigningUrl = new URL(signingPath, getAppBaseUrl()).toString();
    const emailResult = await sendEmailViaResend({
      to: recipientEmail,
      subject: `Firma del contrato - ${commerce.businessName}`,
      html: `<p>Se ha generado un enlace de firma para el contrato del comercio <strong>${commerce.businessName}</strong>.</p><p><a href="${absoluteSigningUrl}">Abrir enlace de firma</a></p>`,
    });

    if (!emailResult.ok) {
      console.error("No se pudo enviar el enlace de firma por correo", emailResult.error);
    }

    return {
      success: true as const,
      email: recipientEmail,
      signingUrl: signingPath,
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "No se pudo enviar el contrato a firma",
    };
  }
}

export async function requestCommerceContractOtp(linkToken: string) {
  const normalizedToken = linkToken.trim();
  if (!normalizedToken) {
    return { success: false as const, error: "Enlace de firma inválido" };
  }

  try {
    const commerce = await prisma.commerce.findFirst({
      where: {
        contractSignatureLinkToken: normalizedToken,
      },
      select: {
        id: true,
        legalRepEmail: true,
        user: {
          select: {
            email: true,
          },
        },
        contractSignatureStatus: true,
      },
    });

    if (!commerce || commerce.contractSignatureStatus !== CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT) {
      return { success: false as const, error: "El enlace de firma no está disponible" };
    }

    const otpCode = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await prisma.commerce.update({
      where: { id: commerce.id },
      data: {
        contractSignatureOtpHash: hashContractOtpCode(otpCode),
        contractSignatureOtpExpiresAt: expiresAt,
      },
    });

    if (process.env.DEMO_SHOW_OTP_CODE === "true") {
      console.log("CÓDIGO OTP GENERADO:", otpCode);
    }

    const recipientEmail = commerce.legalRepEmail?.trim() || commerce.user?.email?.trim() || null;
    if (recipientEmail) {
      const emailResult = await sendEmailViaResend({
        to: recipientEmail,
        subject: "Código OTP para firma del contrato",
        html: `<p>Su código OTP para firmar el contrato es:</p><p style="font-size:20px;font-weight:700;letter-spacing:2px">${otpCode}</p><p>Este código expira en 5 minutos.</p>`,
      });

      if (!emailResult.ok) {
        console.error("No se pudo enviar el OTP por correo", emailResult.error);
      }
    } else {
      console.error("No hay correo registrado para enviar el OTP");
    }

    return {
      success: true as const,
      email: recipientEmail,
      expiresAt: expiresAt.toISOString(),
      code: process.env.NODE_ENV !== "production" || process.env.DEMO_SHOW_OTP_CODE === "true" ? otpCode : null,
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "No se pudo generar el código OTP",
    };
  }
}

export async function confirmCommerceContractOtpSignature(input: {
  linkToken: string;
  code: string;
  acceptTerms: boolean;
}) {
  const normalizedToken = input.linkToken.trim();
  const otpCode = input.code.trim();

  if (!normalizedToken) {
    return { success: false as const, error: "Enlace de firma inválido" };
  }

  if (!input.acceptTerms) {
    return { success: false as const, error: "Debe aceptar los términos antes de firmar" };
  }

  if (!/^\d{6}$/.test(otpCode)) {
    return { success: false as const, error: "El código OTP debe tener 6 dígitos" };
  }

  try {
    const commerce = await prisma.commerce.findFirst({
      where: {
        contractSignatureLinkToken: normalizedToken,
      },
      select: {
        id: true,
        businessName: true,
        nit: true,
        legalRep: true,
        legalRepresentative: true,
        businessLine: true,
        financialEntity: true,
        redescuentoPct: true,
        contractSignatureStatus: true,
        contractSignatureOtpHash: true,
        contractSignatureOtpExpiresAt: true,
      },
    });

    if (!commerce || commerce.contractSignatureStatus !== CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT) {
      return { success: false as const, error: "La solicitud de firma ya no está disponible" };
    }

    const bypassEnabled = process.env.NODE_ENV !== "production" && otpCode === "123456";

    if (!commerce.contractSignatureOtpHash || !commerce.contractSignatureOtpExpiresAt) {
      if (!bypassEnabled) {
        return { success: false as const, error: "Primero debe solicitar el código OTP" };
      }
    }

    if (!bypassEnabled && commerce.contractSignatureOtpExpiresAt && commerce.contractSignatureOtpExpiresAt <= new Date()) {
      return { success: false as const, error: "El código OTP ya expiró. Solicite uno nuevo" };
    }

    if (!bypassEnabled && commerce.contractSignatureOtpHash !== hashContractOtpCode(otpCode)) {
      return { success: false as const, error: "El código OTP no es válido" };
    }

    const signedAt = new Date();
    const ipAddress = await getRequestIpAddress();
    let signedContractUrl = DIGITAL_SIGNED_CONTRACT_MOCK_URL;

    try {
      const pdfBuffer = await buildDigitallySignedContractPdfBuffer({
        businessName: commerce.businessName,
        nit: commerce.nit,
        legalRepresentative: commerce.legalRepresentative?.trim() || commerce.legalRep,
        businessLine: commerce.businessLine,
        financialEntity: commerce.financialEntity,
        redescuentoPct: Number(commerce.redescuentoPct),
        signedAt,
        ipAddress,
      });
      const upload = await uploadBufferToS3({
        key: `commerces/${commerce.id}/contracts/${crypto.randomUUID()}-${DIGITAL_SIGNED_CONTRACT_FILE_NAME}`,
        body: pdfBuffer,
        contentType: "application/pdf",
      });
      signedContractUrl = upload.url;
    } catch (error) {
      console.error("No se pudo almacenar el contrato firmado en S3", error);
      if (process.env.NODE_ENV === "production") {
        return {
          success: false as const,
          error: "No se pudo almacenar el contrato firmado en AWS S3. Verifique la configuración del bucket.",
        };
      }
    }

    await prisma.commerce.update({
      where: { id: commerce.id },
      data: {
        contractSignatureStatus: CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL,
        contractUrl: signedContractUrl,
        contractSignatureOtpHash: null,
        contractSignatureOtpExpiresAt: null,
        contractSignedAt: signedAt,
        contractSignedIp: ipAddress,
        contractTermsAcceptedAt: signedAt,
        contractSignedFileName: DIGITAL_SIGNED_CONTRACT_FILE_NAME,
      },
    });

    revalidatePath("/contracts");
    revalidatePath(`/contract-sign/${normalizedToken}`);

    return {
      success: true as const,
      signedAt: signedAt.toISOString(),
      ipAddress,
      fileName: DIGITAL_SIGNED_CONTRACT_FILE_NAME,
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "No se pudo confirmar la firma digital",
    };
  }
}

export async function activateCommerce(formData: FormData) {
  const auth = await requireUser(["GESTOR_FINANCIERO", "ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const commerceId = (formData.get("commerceId") as string | null)?.trim();
  const contractUrl = (formData.get("contractUrl") as string | null)?.trim();
  const contractFileName = (formData.get("contractFileName") as string | null)?.trim() || null;

  if (!commerceId) {
    return { success: false, error: "Debe seleccionar el comercio y cargar el contrato firmado" };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const commerce = await tx.commerce.findUnique({
        where: { id: commerceId },
        select: {
          id: true,
          businessName: true,
          legalRepEmail: true,
          onboardingStep: true,
          status: true,
          commerceCode: true,
          avantiStatus: true,
          contractUrl: true,
          contractSignatureStatus: true,
          contractSignedFileName: true,
        },
      });

      if (!commerce) {
        throw new Error("No se encontró el comercio seleccionado");
      }

      if (commerce.status === "REJECTED") {
        throw new Error("El comercio está rechazado y no puede activarse");
      }

      if (commerce.onboardingStep !== COMMERCE_STAGE_MANAGER_APPROVED) {
        throw new Error("El comercio aún no está listo para la creación del contrato MF");
      }

      if (commerce.avantiStatus !== AVANTI_STATUS_APPROVED) {
        throw new Error("La validacion del supervisor de contrato debe estar aprobada antes de activar el comercio");
      }

      const effectiveContractUrl = contractUrl || commerce.contractUrl;
      if (!effectiveContractUrl) {
        throw new Error("Debe cargar el contrato firmado o completar la firma digital antes de activar");
      }

      const validatedContractUrl = validateCommerceStorageUrl(effectiveContractUrl, "el contrato firmado");
      if (!validatedContractUrl.ok) {
        throw new Error(validatedContractUrl.error);
      }

      let nextCommerceCode = commerce.commerceCode;
      if (!nextCommerceCode) {
        const existingCodes = await tx.commerce.findMany({
          where: {
            commerceCode: {
              startsWith: "COM-",
            },
          },
          select: {
            commerceCode: true,
          },
        });

        const latestNumber = existingCodes.reduce((max, item) => {
          const current = Number(item.commerceCode?.replace("COM-", "") ?? "0");
          return Number.isFinite(current) && current > max ? current : max;
        }, 0);
        nextCommerceCode = buildCommerceCode(Number.isFinite(latestNumber) ? latestNumber + 1 : 1);
      }

      await tx.commerce.update({
        where: { id: commerceId },
        data: {
          commerceCode: nextCommerceCode,
          contractUrl: validatedContractUrl.url,
          contractSignedFileName:
            contractFileName ||
            commerce.contractSignedFileName ||
            (commerce.contractSignatureStatus === CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL
              ? DIGITAL_SIGNED_CONTRACT_FILE_NAME
              : null),
          status: COMMERCE_STATUS_ACTIVE,
          onboardingStep: COMMERCE_STAGE_COMPLETED,
          activatedById: auth.user.id,
          activatedAt: new Date(),
        },
      });

      await tx.commerceAttachment.create({
        data: {
          commerceId,
          type: "CONTRATO_CORRESPONSABILIDAD_FIRMADO",
          url: validatedContractUrl.url,
        },
      });

      await ensureCommercePortalUserTx(tx, {
        commerceId,
        email: commerce.legalRepEmail || "",
        businessName: commerce.businessName,
      });

      return { commerceCode: nextCommerceCode };
    });

    revalidatePath("/contracts");
    revalidatePath("/financial-manager/activation-history");
    revalidatePath("/overview");
    revalidatePath("/commerces");
    revalidatePath("/tracking");
    revalidatePath("/sales");
    return { success: true, commerceCode: result.commerceCode };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No se pudo activar el comercio",
    };
  }
}

async function readAdvisorModuleRoles() {
  const selections = await readAdvisorPermissionSelections();
  const allowedRoles = selections
    .filter((permission) => permission.enabledActionKeys.length > 0)
    .map((permission) => permission.role);

  return Array.from(new Set(["ADMIN", ...allowedRoles]));
}

async function readAdvisorManagementRoles() {
  const selections = await readAdvisorPermissionSelections();
  const managementRoles = selections
    .filter((permission) => permission.enabledActionKeys.includes(ADVISOR_DIRECTORY_ACTION_KEY))
    .map((permission) => permission.role);

  return Array.from(new Set(["ADMIN", ...managementRoles]));
}

function mapAdvisorDirectoryItem(
  advisor: {
    id: string;
    codigoAsesor: string | null;
    name: string;
    email: string;
    cedula: string | null;
    direccionResidencia: string | null;
    active: boolean;
    documents: Array<{
      id: string;
      name: string;
      url: string | null;
      content: Uint8Array | null;
    }>;
  },
): AdvisorDirectoryItem {
  const documents = new Map(advisor.documents.map((doc) => [doc.name, doc]));
  const cedulaDoc = documents.get("ASESOR_CEDULA") ?? null;
  const hojaVidaDoc = documents.get("ASESOR_HOJA_VIDA") ?? null;

  return {
    id: advisor.id,
    codigoAsesor: advisor.codigoAsesor,
    cedula: advisor.cedula,
    name: advisor.name,
    email: advisor.email,
    direccionResidencia: advisor.direccionResidencia,
    cedulaDocumentoUrl: cedulaDoc ? buildUserDocumentUrl(cedulaDoc) : null,
    hojaVidaUrl: hojaVidaDoc ? buildUserDocumentUrl(hojaVidaDoc) : null,
    active: advisor.active,
  };
}

function shouldDisplayAdvisorInCommercialModule(advisor: {
  name: string;
  email: string;
}) {
  const normalizedEmail = advisor.email.trim().toLowerCase();
  const normalizedName = advisor.name.trim().toLowerCase();

  if ((OFFICIAL_INTERNAL_USER_EMAILS as readonly string[]).includes(normalizedEmail)) {
    return false;
  }

  if (normalizedEmail.endsWith("@advisor.local")) {
    return false;
  }

  if (normalizedName.startsWith("pruebas ")) {
    return false;
  }

  return true;
}

export async function getAdvisorModuleRoles() {
  return readAdvisorModuleRoles();
}

export async function getAdvisorPermissionSelections() {
  return readAdvisorPermissionSelections();
}

export async function updateAdvisorPermissionSelection(
  role: AdvisorPermissionRoleKey,
  actionKey: AdvisorPermissionActionKey,
  enabled: boolean,
) {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) {
    return {
      success: false,
      error: auth.error,
      selections: await readAdvisorPermissionSelections(),
      directoryRoles: await readAdvisorModuleRoles(),
    };
  }

  const roleDefinition = ADVISOR_PERMISSION_ROLE_DEFINITIONS.find((permission) => permission.role === role);
  if (!roleDefinition) {
    return {
      success: false,
      error: "Rol no soportado en la matriz de permisos",
      selections: await readAdvisorPermissionSelections(),
      directoryRoles: await readAdvisorModuleRoles(),
    };
  }

  const actionDefinition = ADVISOR_PERMISSION_ACTION_DEFINITIONS.find(
    (permission) => permission.actionKey === actionKey,
  );
  if (!actionDefinition) {
    return {
      success: false,
      error: "La accion seleccionada no pertenece a la matriz de delegacion",
      selections: await readAdvisorPermissionSelections(),
      directoryRoles: await readAdvisorModuleRoles(),
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.moduleRoleAccess.deleteMany({
        where: {
          moduleKey: actionKey,
          role: roleDefinition.role,
        },
      });

      if (enabled) {
        await tx.moduleRoleAccess.create({
          data: {
            moduleKey: actionKey,
            role: roleDefinition.role,
            enabled: true,
          },
        });
      }
    });

    const persistedSelections = await readAdvisorPermissionSelections();
    const directoryRoles = await readAdvisorModuleRoles();
    revalidatePath("/advisors");
    revalidatePath("/overview");
    revalidatePath("/login");

    return {
      success: true,
      selections: persistedSelections,
      directoryRoles,
    };
  } catch {
    return {
      success: false,
      error: "No se pudo actualizar la matriz de permisos del modulo",
      selections: await readAdvisorPermissionSelections(),
      directoryRoles: await readAdvisorModuleRoles(),
    };
  }
}

export async function getAdvisorDirectory() {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error, advisors: [] as AdvisorDirectoryItem[] };

  if (!canManageAdvisorDirectory(auth.user)) {
    return { success: false, error: "No autorizado", advisors: [] as AdvisorDirectoryItem[] };
  }

  try {
    const advisors = await prisma.user.findMany({
      where: { role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        codigoAsesor: true,
        name: true,
        email: true,
        cedula: true,
        direccionResidencia: true,
        active: true,
        documents: {
          where: { name: { in: ADVISOR_PERSONAL_DOCUMENTS.map((doc) => doc.key) } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            url: true,
            content: true,
          },
        },
      },
    });

    return {
      success: true,
      advisors: advisors
        .filter(shouldDisplayAdvisorInCommercialModule)
        .map(mapAdvisorDirectoryItem),
    };
  } catch {
    return {
      success: false,
      error: "No se pudo consultar el directorio de asesores",
      advisors: [] as AdvisorDirectoryItem[],
    };
  }
}

export async function getAdvisorPerformanceSummary() {
  const auth = await requireUser();
  if (!auth.ok) {
    return {
      success: false,
      error: auth.error,
      advisors: [] as AdvisorPerformanceSummaryItem[],
    };
  }

  if (!canManageAdvisorDirectory(auth.user)) {
    return {
      success: false,
      error: "No autorizado",
      advisors: [] as AdvisorPerformanceSummaryItem[],
    };
  }

  try {
    const advisors = await prisma.user.findMany({
      where: { role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        codigoAsesor: true,
        name: true,
        email: true,
        cedula: true,
        direccionResidencia: true,
        active: true,
        documents: {
          where: { name: { in: ADVISOR_PERSONAL_DOCUMENTS.map((doc) => doc.key) } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            url: true,
            content: true,
          },
        },
        advisorOwnedCommerces: {
          select: {
            id: true,
            sales: {
              select: {
                saleValue: true,
              },
            },
          },
        },
      },
    });

    return {
      success: true,
      advisors: advisors
        .filter(shouldDisplayAdvisorInCommercialModule)
        .map((advisor) => {
          const linkedCommerces = advisor.advisorOwnedCommerces.length;
          const totalSales = advisor.advisorOwnedCommerces.reduce((commerceAccumulator, commerce) => {
            return (
              commerceAccumulator +
              commerce.sales.reduce((salesAccumulator, sale) => salesAccumulator + Number(sale.saleValue), 0)
            );
          }, 0);
          const generatedCommissions = totalSales * 0.1;

          return {
            advisor: mapAdvisorDirectoryItem(advisor),
            linkedCommerces,
            totalSales,
            generatedCommissions,
            status: advisor.active ? (totalSales > 0 ? "Activo" : "Sin ventas") : "Inactivo",
          };
        }),
    };
  } catch {
    return {
      success: false,
      error: "No se pudo consultar el resumen comercial de asesores",
      advisors: [] as AdvisorPerformanceSummaryItem[],
    };
  }
}

export async function toggleAdvisorStatus(advisorId: string) {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!canManageAdvisorDirectory(auth.user)) {
    return { success: false, error: "No autorizado" };
  }

  try {
    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
      select: { id: true, active: true },
    });

    if (!advisor) {
      return { success: false, error: "Asesor no encontrado" };
    }

    const updated = await prisma.user.update({
      where: { id: advisor.id },
      data: { active: !advisor.active },
      select: { active: true },
    });

    revalidatePath("/advisors");

    return { success: true, active: updated.active };
  } catch {
    return { success: false, error: "No se pudo actualizar el estado del asesor" };
  }
}

export async function deleteAdvisor(advisorId: string) {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!canManageAdvisorDirectory(auth.user)) {
    return { success: false, error: "No autorizado" };
  }

  try {
    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
      select: { id: true },
    });

    if (!advisor) {
      return { success: false, error: "Asesor no encontrado" };
    }

    await prisma.user.delete({
      where: { id: advisor.id },
    });

    revalidatePath("/advisors");
    revalidatePath("/users");

    return { success: true };
  } catch {
    return { success: false, error: "No se pudo eliminar el asesor" };
  }
}

export async function resetAdvisorPassword(advisorId: string) {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!canManageAdvisorDirectory(auth.user)) {
    return { success: false, error: "No autorizado" };
  }

  const normalizedId = advisorId.trim();
  if (!normalizedId) {
    return { success: false, error: "Asesor no válido" };
  }

  try {
    const advisor = await prisma.user.findFirst({
      where: { id: normalizedId, role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
      select: { id: true },
    });

    if (!advisor) {
      return { success: false, error: "Asesor no encontrado" };
    }

    const defaultPassword =
      (process.env.INTERNAL_USERS_DEFAULT_PASSWORD || "Appmototool2026!").trim() || "Appmototool2026!";
    const passwordHash = await hash(defaultPassword, 10);
    await prisma.user.update({
      where: { id: advisor.id },
      data: { password: passwordHash },
    });

    revalidatePath("/advisors");
    revalidatePath("/users");
    return { success: true as const };
  } catch {
    return { success: false as const, error: "No se pudo restablecer la contraseña del asesor" };
  }
}

export async function deleteAdvisorTestRecords() {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  if (process.env.NODE_ENV === "production") {
    return { success: false, error: "Acción no disponible en producción" };
  }

  try {
    const result = await prisma.user.deleteMany({
      where: {
        role: { in: [...ADVISOR_COMPATIBLE_ROLES] },
        name: {
          in: ["Pruebas Diana 1", "Pruebas Diana 3", "Pruebas Diana 4"],
        },
      },
    });

    revalidatePath("/advisors");
    revalidatePath("/users");

    return { success: true, count: result.count };
  } catch {
    return { success: false, error: "No se pudieron eliminar los asesores de prueba" };
  }
}

export async function createAdvisor(formData: FormData) {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  if (!canManageAdvisorDirectory(auth.user)) {
    return { success: false, error: "No autorizado" };
  }

  const advisorId = (formData.get("advisorId") as string | null)?.trim() || null;
  const cedula = (formData.get("cedula") as string | null)?.trim();
  const name = (formData.get("name") as string | null)?.trim();
  const email = (formData.get("email") as string | null)?.trim().toLowerCase();
  const direccionResidencia = (formData.get("direccionResidencia") as string | null)?.trim();
  const advisorDocuments = ADVISOR_PERSONAL_DOCUMENTS.map((document) =>
    buildAdvisorPersonalDocumentPayload(formData, document.key),
  ).filter(Boolean) as Array<NonNullable<ReturnType<typeof buildAdvisorPersonalDocumentPayload>>>;

  const fieldValidation = advisorRegistrationSchema.safeParse({
    cedula,
    name,
    email,
    direccionResidencia,
  });

  if (!fieldValidation.success) {
    const flattened = fieldValidation.error.flatten().fieldErrors;
    const firstError =
      flattened.cedula?.[0] ??
      flattened.name?.[0] ??
      flattened.email?.[0] ??
      flattened.direccionResidencia?.[0] ??
      "Cédula, nombre, correo y dirección son requeridos";

    return { success: false, error: firstError };
  }

  const parsedFields = fieldValidation.data;

  try {
    if (advisorId) {
      const existingAdvisor = await prisma.user.findFirst({
        where: { id: advisorId, role: { in: [...ADVISOR_COMPATIBLE_ROLES] } },
        select: { id: true },
      });

      if (!existingAdvisor) {
        return { success: false, error: "Asesor no encontrado" };
      }

      const existingDocs = await prisma.document.findMany({
        where: { userId: advisorId, name: { in: ADVISOR_PERSONAL_DOCUMENTS.map((doc) => doc.key) } },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true },
      });

      const hasExistingCedula = existingDocs.some((doc) => doc.name === "ASESOR_CEDULA");
      const hasIncomingCedula = advisorDocuments.some((doc) => doc.name === "ASESOR_CEDULA");
      if (!hasExistingCedula && !hasIncomingCedula) {
        return { success: false, error: "Debe adjuntar la cédula del asesor" };
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: advisorId },
          data: {
            name: parsedFields.name,
            email: parsedFields.email,
            cedula: parsedFields.cedula,
            direccionResidencia: parsedFields.direccionResidencia,
            role: "ASESOR_COMERCIAL",
          },
        });

        for (const documentPayload of advisorDocuments) {
          const currentDocument = await tx.document.findFirst({
            where: { userId: advisorId, name: documentPayload.name },
            orderBy: { createdAt: "desc" },
            select: { id: true },
          });

          if (currentDocument) {
            await tx.document.update({
              where: { id: currentDocument.id },
              data: documentPayload,
            });
            continue;
          }

          await tx.document.create({
            data: {
              userId: advisorId,
              ...documentPayload,
            },
          });
        }
      });

      const updatedAdvisor = await prisma.user.findUnique({
        where: { id: advisorId },
        select: {
          id: true,
          codigoAsesor: true,
          name: true,
          email: true,
          cedula: true,
          direccionResidencia: true,
          active: true,
          documents: {
            where: { name: { in: ADVISOR_PERSONAL_DOCUMENTS.map((doc) => doc.key) } },
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              name: true,
              url: true,
              content: true,
            },
          },
        },
      });

      if (!updatedAdvisor) {
        return { success: false, error: "No se pudo recargar el asesor actualizado" };
      }

      revalidatePath("/advisors");
      revalidatePath("/users");

      return {
        success: true,
        mode: "updated" as const,
        userId: advisorId,
        ...mapAdvisorDirectoryItem(updatedAdvisor),
      };
    }

    const hasCedulaDoc = advisorDocuments.some((doc) => doc.name === "ASESOR_CEDULA");
    if (!hasCedulaDoc) {
      return { success: false, error: "Debe adjuntar la cédula del asesor" };
    }

    const defaultPassword = process.env.INTERNAL_USERS_DEFAULT_PASSWORD || "Appmototool2026!";
    const passwordHash = await hash(defaultPassword, 10);
    let lastUniqueError: string | null = null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const codigoAsesor = await generateCodigoAsesor();

      try {
        const user = await prisma.user.create({
          data: {
            email: parsedFields.email,
            name: parsedFields.name,
            password: passwordHash,
            role: "ASESOR_COMERCIAL",
            codigoAsesor,
            cedula: parsedFields.cedula,
            direccionResidencia: parsedFields.direccionResidencia,
            active: true,
            documents: {
              create: advisorDocuments.map((doc) => ({
                name: doc.name,
                url: doc.url,
                fileName: doc.fileName,
                contentType: doc.contentType,
                content: null,
              })),
            },
          },
          select: {
            id: true,
            codigoAsesor: true,
            name: true,
            email: true,
            cedula: true,
            direccionResidencia: true,
            active: true,
            documents: {
              where: { name: { in: ADVISOR_PERSONAL_DOCUMENTS.map((doc) => doc.key) } },
              orderBy: { createdAt: "desc" },
              select: {
                id: true,
                name: true,
                url: true,
                content: true,
              },
            },
          },
        });

        revalidatePath("/advisors");
        revalidatePath("/users");

        return {
          success: true,
          mode: "created" as const,
          userId: user.id,
          ...mapAdvisorDirectoryItem(user),
        };
      } catch (error) {
        if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
          const rawTarget = (error as { meta?: { target?: string | string[] } }).meta?.target;
          const targets = Array.isArray(rawTarget) ? rawTarget : rawTarget ? [rawTarget] : [];
          const normalizedTargets = targets.map((value) => String(value));

          if (normalizedTargets.some((target) => target.includes("email"))) {
            return { success: false, error: "Ya existe un asesor con ese correo" };
          }

          if (normalizedTargets.some((target) => target.includes("codigoAsesor"))) {
            lastUniqueError = "No se pudo generar un código de asesor único";
            continue;
          }

          lastUniqueError = "Conflicto de unicidad al crear el asesor";
          continue;
        }

        throw error;
      }
    }

    return { success: false, error: lastUniqueError || "No se pudo generar un código de asesor único" };
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
      const rawTarget = (error as { meta?: { target?: string | string[] } }).meta?.target;
      const targets = Array.isArray(rawTarget) ? rawTarget : rawTarget ? [rawTarget] : [];
      const normalizedTargets = targets.map((value) => String(value));
      if (normalizedTargets.some((target) => target.includes("email"))) {
        return { success: false, error: "Ya existe un asesor con ese correo" };
      }
      if (normalizedTargets.some((target) => target.includes("codigoAsesor"))) {
        return { success: false, error: "No se pudo generar un código de asesor único" };
      }
      return { success: false, error: "Conflicto de unicidad al crear el asesor" };
    }
    return { success: false, error: "Error al crear asesor" };
  }
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

function computeDatacreditoSimulation(cc: string) {
  const digits = cc.replace(/\D/g, "");
  const sum = digits.split("").reduce((acc, ch) => acc + Number(ch), 0);
  const score = 450 + (sum % 351);
  const last = digits.at(-1);
  const hasDefaults = last === "0" || last === "5";
  return { score, hasDefaults };
}

export async function runDatacreditoSimulation(formData: FormData) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "COMERCIO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const clientCc = (formData.get("clientCc") as string | null)?.trim();
  const fullName = (formData.get("fullName") as string | null)?.trim();
  const phone = (formData.get("phone") as string | null)?.trim() || null;
  const email = (formData.get("email") as string | null)?.trim() || null;
  const requestedRaw = (formData.get("requestedAmount") as string | null)?.trim();
  const termRaw = (formData.get("termMonths") as string | null)?.trim();
  const commerceIdFromForm = (formData.get("commerceId") as string | null)?.trim() || null;
  const commerceId = auth.user.role === "COMERCIO" ? auth.user.commerceId : commerceIdFromForm;

  if (!clientCc || !fullName || !requestedRaw || !termRaw) {
    return { success: false, error: "Complete los campos requeridos" };
  }

  const requestedAmount = Number(requestedRaw);
  const termMonths = Number(termRaw);
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    return { success: false, error: "Monto solicitado inválido" };
  }
  if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 36) {
    return { success: false, error: "Plazo inválido (1 a 36 meses)" };
  }

  const { score, hasDefaults } = computeDatacreditoSimulation(clientCc);
  const decision = score >= 650 && !hasDefaults ? "APPROVED" : "REJECTED";
  const approvedLimit =
    decision === "APPROVED"
      ? Math.min(requestedAmount, Math.max(500_000, score * 10_000))
      : null;

  try {
    const client = await prisma.client.upsert({
      where: { cc: clientCc },
      update: { fullName, phone, email, creditLimit: approvedLimit ?? undefined },
      create: { cc: clientCc, fullName, phone, email, creditLimit: approvedLimit ?? undefined },
    });

    await prisma.creditBureauCheck.create({
      data: {
        clientId: client.id,
        score,
        hasDefaults,
        decision,
        approvedLimit: approvedLimit ?? undefined,
        rawPayload: JSON.stringify({
          cc: clientCc,
          requestedAmount,
          termMonths,
          score,
          hasDefaults,
          ts: new Date().toISOString(),
        }),
      },
    });

    if (decision !== "APPROVED" || !approvedLimit) {
      revalidatePath("/risk");
      revalidatePath("/b2b");
      return { success: true, decision, score, hasDefaults, approvedLimit: null };
    }

    const monthlyRate = 0.029;
    const principal = approvedLimit;
    const payment = (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -termMonths));

    const loan = await prisma.loan.create({
      data: {
        clientId: client.id,
        commerceId,
        status: "APPROVED",
        principal,
        approvedLimit: principal,
        interestRate: monthlyRate,
        termMonths,
        score,
      },
    });

    let remaining = principal;
    const installments = Array.from({ length: termMonths }).map((_, idx) => {
      const interest = remaining * monthlyRate;
      let principalPart = payment - interest;
      if (idx === termMonths - 1) {
        principalPart = remaining;
      }

      remaining = Math.max(0, remaining - principalPart);
      const total = principalPart + interest;

      return {
        loanId: loan.id,
        number: idx + 1,
        dueDate: addMonths(new Date(), idx + 1),
        principal: Number(principalPart.toFixed(2)),
        interest: Number(interest.toFixed(2)),
        total: Number(total.toFixed(2)),
        status: "PENDING",
      };
    });

    await prisma.installment.createMany({ data: installments });

    revalidatePath("/risk");
    revalidatePath("/b2b");
    revalidatePath("/b2c");
    return { success: true, decision, score, hasDefaults, approvedLimit, loanId: loan.id };
  } catch {
    return { success: false, error: "Error al ejecutar Datacrédito simulado" };
  }
}

export async function getClientPortfolio(clientCc: string) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "COMERCIO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const cc = clientCc.trim();
  if (!cc) return { success: false, error: "CC requerida" };

  const client = await prisma.client.findUnique({
    where: { cc },
    include: {
      loans: {
        include: {
          installments: { orderBy: { number: "asc" } },
          transactions: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      },
      creditChecks: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });

  if (!client) return { success: false, error: "Cliente no encontrado" };

  return {
    success: true,
    client: {
      id: client.id,
      cc: client.cc,
      fullName: client.fullName,
      creditLimit: client.creditLimit ? Number(client.creditLimit) : null,
      creditChecks: client.creditChecks.map((c) => ({
        id: c.id,
        score: c.score,
        hasDefaults: c.hasDefaults,
        decision: c.decision,
        approvedLimit: c.approvedLimit ? Number(c.approvedLimit) : null,
        createdAt: c.createdAt.toISOString(),
      })),
      loans: client.loans.map((l) => ({
        id: l.id,
        status: l.status,
        principal: Number(l.principal),
        approvedLimit: Number(l.approvedLimit),
        interestRate: Number(l.interestRate),
        termMonths: l.termMonths,
        score: l.score,
        createdAt: l.createdAt.toISOString(),
        installments: l.installments.map((i) => ({
          id: i.id,
          number: i.number,
          dueDate: i.dueDate.toISOString(),
          principal: Number(i.principal),
          interest: Number(i.interest),
          total: Number(i.total),
          status: i.status,
          paidAt: i.paidAt ? i.paidAt.toISOString() : null,
        })),
      })),
    },
  };
}

export async function createPsePayment(formData: FormData) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "COMERCIO", "CLIENTE"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const installmentId = (formData.get("installmentId") as string | null)?.trim();
  const amountRaw = (formData.get("amount") as string | null)?.trim();
  if (!installmentId || !amountRaw) return { success: false, error: "Pago inválido" };

  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) return { success: false, error: "Monto inválido" };

  try {
    const installment = await prisma.installment.findUnique({
      where: { id: installmentId },
      include: { loan: true },
    });
    if (!installment) return { success: false, error: "Cuota no encontrada" };
    if (installment.status === "PAID") return { success: true };

    if (auth.user.role === "CLIENTE") {
      if (!auth.user.clientId || installment.loan.clientId !== auth.user.clientId) {
        return { success: false, error: "No autorizado" };
      }
    }

    const externalRef = crypto.randomUUID();

    await prisma.$transaction([
      prisma.transaction.create({
        data: {
          loanId: installment.loanId,
          installmentId: installment.id,
          type: "PAYMENT_PSE",
          provider: "PSE_SIMULATED",
          amount,
          status: "APPROVED",
          externalRef,
        },
      }),
      prisma.installment.update({
        where: { id: installment.id },
        data: { status: "PAID", paidAt: new Date() },
      }),
    ]);

    revalidatePath("/b2c");
    return { success: true };
  } catch {
    return { success: false, error: "Error al procesar PSE" };
  }
}

export async function generateOtp(clientId: string) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "COMERCIO", "CLIENTE"]);
  if (!auth.ok) return { success: false as const, error: auth.error };

  if (auth.user.role === "CLIENTE") {
    if (!auth.user.clientId || auth.user.clientId !== clientId) {
      return { success: false as const, error: "No autorizado" };
    }
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  try {
    await prisma.otpToken.create({
      data: {
        clientId,
        code,
        purpose: "IN_PERSON_PURCHASE",
        expiresAt,
      },
    });

    const canReveal = process.env.DEMO_SHOW_OTP_CODE === "true";
    return { success: true as const, code: canReveal ? code : null, expiresAt: expiresAt.toISOString() };
  } catch {
    return { success: false as const, error: "No se pudo generar OTP" };
  }
}

export async function verifyOtp(clientId: string, code: string) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "COMERCIO", "CLIENTE"]);
  if (!auth.ok) return { success: false as const, error: auth.error };

  if (auth.user.role === "CLIENTE") {
    if (!auth.user.clientId || auth.user.clientId !== clientId) {
      return { success: false as const, error: "No autorizado" };
    }
  }

  const value = code.trim();
  if (!value) return { success: false as const, error: "Código requerido" };

  const token = await prisma.otpToken.findFirst({
    where: {
      clientId,
      code: value,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!token) return { success: false as const, error: "Código inválido o expirado" };

  await prisma.otpToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
  return { success: true as const };
}

export async function getMyPortfolio() {
  const auth = await requireUser(["CLIENTE"]);
  if (!auth.ok) return { success: false as const, error: auth.error };
  if (!auth.user.clientId) return { success: false as const, error: "Cliente no asociado" };

  const client = await prisma.client.findUnique({
    where: { id: auth.user.clientId },
    include: {
      loans: {
        include: {
          installments: { orderBy: { number: "asc" } },
          transactions: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      },
      creditChecks: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });

  if (!client) return { success: false as const, error: "Cliente no encontrado" };

  return {
    success: true as const,
    client: {
      id: client.id,
      cc: client.cc,
      fullName: client.fullName,
      creditLimit: client.creditLimit ? Number(client.creditLimit) : null,
      creditChecks: client.creditChecks.map((c) => ({
        id: c.id,
        score: c.score,
        hasDefaults: c.hasDefaults,
        decision: c.decision,
        approvedLimit: c.approvedLimit ? Number(c.approvedLimit) : null,
        createdAt: c.createdAt.toISOString(),
      })),
      loans: client.loans.map((l) => ({
        id: l.id,
        status: l.status,
        principal: Number(l.principal),
        approvedLimit: Number(l.approvedLimit),
        interestRate: Number(l.interestRate),
        termMonths: l.termMonths,
        score: l.score,
        createdAt: l.createdAt.toISOString(),
        installments: l.installments.map((i) => ({
          id: i.id,
          number: i.number,
          dueDate: i.dueDate.toISOString(),
          principal: Number(i.principal),
          interest: Number(i.interest),
          total: Number(i.total),
          status: i.status,
          paidAt: i.paidAt ? i.paidAt.toISOString() : null,
        })),
      })),
    },
  };
}

