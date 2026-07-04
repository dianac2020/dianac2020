'use server'

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { hash } from "bcryptjs";
import { getCurrentUser } from "@/app/auth-actions";
import crypto from "node:crypto";
import type { AdvisorDirectoryItem } from "@/lib/advisors";
import {
  ADVISOR_DOCUMENT_DEFINITIONS,
  ADVISOR_DIRECTORY_ACTION_KEY,
  ADVISOR_PERMISSION_ACTION_KEYS,
  ADVISOR_PERMISSION_ACTION_DEFINITIONS,
  ADVISOR_PERMISSION_ROLE_KEYS,
  ADVISOR_PERMISSION_ROLE_DEFINITIONS,
  ADVISOR_MODULE_KEY,
  type AdvisorPermissionActionKey,
  type AdvisorPermissionRoleKey,
  type AdvisorPermissionSelection,
  type AdvisorDocumentKey,
} from "@/lib/advisor-module";
import {
  INTERNAL_USER_ROLES,
  OFFICIAL_INTERNAL_USER_EMAILS,
  isInternalUserRole,
  type InternalUserDirectoryItem,
} from "@/lib/internal-users";
import {
  advisorRegistrationSchema,
  getMissingRequiredAdvisorDocuments,
  REQUIRED_ADVISOR_DOCUMENT_KEYS,
} from "@/lib/advisor-validation";
import {
  ADVISOR_RADICATION_DOCUMENTS,
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  LEGACY_COMMERCE_DOCUMENT_TYPES,
} from "@/lib/commerce-flow";

async function requireUser(roles?: string[]) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, error: "No autenticado" };
  if (roles && !roles.includes(user.role)) return { ok: false as const, error: "No autorizado" };
  return { ok: true as const, user };
}

const ADVISOR_DOCUMENT_NAMES = ADVISOR_DOCUMENT_DEFINITIONS.map((document) => document.key);

type CommerceAttachmentInput = {
  type: string;
  url: string;
};

function buildCommerceAttachments(formData: FormData) {
  const advisorRadicationAttachments = ADVISOR_RADICATION_DOCUMENTS.map((document) => ({
    type: document.key,
    url: (formData.get(`${document.key}_URL`) as string | null)?.trim() ?? "",
  }));
  const hasAdvisorRadicationPayload = advisorRadicationAttachments.some((attachment) => attachment.url);

  if (advisorRadicationAttachments.every((attachment) => attachment.url)) {
    const optionalAdvisorAttachments = ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => ({
      type: document.key,
      url: (formData.get(`${document.key}_URL`) as string | null)?.trim() ?? "",
    })).filter((attachment) => attachment.url);

    return {
      success: true as const,
      attachments: [...advisorRadicationAttachments, ...optionalAdvisorAttachments],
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

    attachments.push({ type, url });
  }

  const facadePhotoUrl = (formData.get("FACADE_PHOTO_URL") as string | null)?.trim();
  if (facadePhotoUrl) {
    attachments.push({ type: "FACADE_PHOTO", url: facadePhotoUrl });
  }

  return { success: true as const, attachments };
}

export async function createCommerce(formData: FormData) {
  const auth = await requireUser(["ADMIN", "OPERADOR", "GESTOR_VANTI"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const nit = (formData.get("nit") as string | null)?.trim();
  const businessName = (formData.get("businessName") as string | null)?.trim();
  const legalRep = (formData.get("legalRep") as string | null)?.trim();
  const businessLine = (formData.get("businessLine") as string | null)?.trim();
  const productToSell = (formData.get("productToSell") as string | null)?.trim();
  const redescuentoPctRaw = (formData.get("redescuentoPct") as string | null)?.trim() || "0.06";
  const advisorCode = (formData.get("advisorCode") as string | null)?.trim();

  if (!nit || !businessName || !businessLine || !redescuentoPctRaw) {
    return { success: false, error: "Todos los campos son requeridos" };
  }

  if (auth.user.role === "GESTOR_VANTI" && !advisorCode) {
    return { success: false, error: "El codigo de asesor es obligatorio para radicar el comercio" };
  }

  if (auth.user.role === "GESTOR_VANTI" && !productToSell) {
    return { success: false, error: "El producto a vender es obligatorio para la radicacion" };
  }

  const redescuentoPct = Number(redescuentoPctRaw);
  if (!Number.isFinite(redescuentoPct) || redescuentoPct < 0 || redescuentoPct > 1) {
    return { success: false, error: "RedescuentoPct debe estar entre 0 y 1" };
  }

  const attachmentsResult = buildCommerceAttachments(formData);
  if (!attachmentsResult.success) {
    return { success: false, error: attachmentsResult.error };
  }

  try {
    const commerce = await prisma.commerce.create({
      data: {
        nit,
        businessName,
        legalRep: legalRep || "Pendiente por validar",
        businessLine: productToSell ? `${businessLine} | Producto: ${productToSell}` : businessLine,
        redescuentoPct,
        status: "PENDING",
        onboardingStep: "DOCS_UPLOADED",
        attachments: {
          create: attachmentsResult.attachments.map((attachment) => ({
            type: attachment.type,
            url: attachment.url,
          })),
        },
      },
      select: { id: true, attachments: { select: { id: true } } },
    });
    revalidatePath("/commerces");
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
  const auth = await requireUser(["ADMIN", "OPERADOR"]);
  if (!auth.ok) return { success: false, error: auth.error };
  const attachmentsResult = buildCommerceAttachments(formData);
  if (!attachmentsResult.success) {
    return { success: false, error: attachmentsResult.error };
  }

  try {
    await prisma.$transaction([
      prisma.commerceAttachment.deleteMany({
        where: {
          commerceId,
          type: { in: attachmentsResult.attachments.map((attachment) => attachment.type) },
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
        data: { onboardingStep: "DOCS_UPLOADED", status: "PENDING" },
      }),
    ]);
    revalidatePath("/commerces");
    revalidatePath("/approvals");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al cargar documentos" };
  }
}

export async function complianceApproveCommerce(commerceId: string) {
  const auth = await requireUser(["ADMIN", "OFICIAL_CUMPLIMIENTO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.commerce.update({
      where: { id: commerceId },
      data: {
        onboardingStep: "COMPLIANCE_APPROVED",
        status: "PENDING",
      },
    });
    revalidatePath("/approvals");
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
        onboardingStep: "MANAGER_APPROVED",
        status: "APPROVED",
      },
    });
    revalidatePath("/approvals");
    revalidatePath("/commerces");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al aprobar (asesor comercial)" };
  }
}

export async function rejectCommerce(commerceId: string) {
  const auth = await requireUser(["ADMIN", "OFICIAL_CUMPLIMIENTO"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.commerce.update({
      where: { id: commerceId },
      data: {
        status: "REJECTED",
      },
    });
    revalidatePath("/approvals");
    revalidatePath("/commerces");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al rechazar comercio" };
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
  const productId = (formData.get("productId") as string | null)?.trim();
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

  if (!clientCc || !clientName || !productId || !saleValueRaw || !installmentsRaw) {
    return { success: false, error: "Complete los campos requeridos" };
  }

  const clientPhotoFinalUrl = clientPhotoUrl || (clientPhoto?.name ? `/mock-files/${clientPhoto.name}` : "");
  const deliveryPhotoFinalUrl = deliveryPhotoUrl || (deliveryPhoto?.name ? `/mock-files/${deliveryPhoto.name}` : "");

  if (!clientPhotoFinalUrl || !deliveryPhotoFinalUrl) {
    return { success: false, error: "Debe cargar evidencia del cliente y de entrega" };
  }

  const gpsLat = gpsLatRaw ? Number(gpsLatRaw) : NaN;
  const gpsLong = gpsLongRaw ? Number(gpsLongRaw) : NaN;
  const gpsAccuracy = gpsAccuracyRaw ? Number(gpsAccuracyRaw) : NaN;
  if (!Number.isFinite(gpsLat) || !Number.isFinite(gpsLong) || !Number.isFinite(gpsAccuracy)) {
    return { success: false, error: "La evidencia de entrega requiere coordenadas GPS y precisión" };
  }

  if (gpsAccuracy > 50) {
    return { success: false, error: "La precisión del GPS debe ser mejor o igual a 50m" };
  }

  const saleValue = Number(saleValueRaw);
  const installments = Number(installmentsRaw);
  if (!Number.isFinite(saleValue) || saleValue <= 0) return { success: false, error: "Valor de venta inválido" };
  if (!Number.isInteger(installments) || installments <= 0) return { success: false, error: "Cuotas inválidas" };

  try {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) return { success: false, error: "Producto inválido" };
    if (product.requiresSerial && !serial) return { success: false, error: "El producto requiere serial" };

    const client = await prisma.client.upsert({
      where: { cc: clientCc },
      update: { fullName: clientName },
      create: { cc: clientCc, fullName: clientName },
    });

    await prisma.sale.create({
      data: {
        commerceId,
        clientId: client.id,
        productId,
        saleValue,
        installments,
        serial,
        evidences: {
          create: [
            {
              type: "CLIENT_PHOTO",
              url: clientPhotoFinalUrl,
            },
            {
              type: "PRODUCT_DELIVERY_PHOTO",
              url: deliveryPhotoFinalUrl,
              gpsLat,
              gpsLong,
              gpsAccuracy,
            },
          ],
        },
      },
    });

    revalidatePath("/sales");
    revalidatePath("/overview");
    return { success: true };
  } catch {
    return { success: false, error: "Error al registrar venta" };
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
}): InternalUserDirectoryItem {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: isInternalUserRole(user.role) ? user.role : "ADMIN",
    active: user.active,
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
      },
    });

    const rolePriority: Record<string, number> = {
      ADMIN: 0,
      GESTOR_VANTI: 1,
      OFICIAL_CUMPLIMIENTO: 2,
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

function generateCodigoAsesor() {
  return `ASE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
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

function buildAdvisorDocumentUrl(document: { id: string; url: string | null; content: Uint8Array | null }) {
  return document.content || document.url ? `/api/documents/${document.id}` : null;
}

function mapAdvisorDirectoryItem(
  advisor: {
    id: string;
    codigoAsesor: string | null;
    name: string;
    cedula: string | null;
    actividadEconomica: string | null;
    productoVender: string | null;
    active: boolean;
    documents: Array<{
      id: string;
      name: string;
      url: string | null;
      content: Uint8Array | null;
    }>;
  },
): AdvisorDirectoryItem {
  const documents = Object.fromEntries(
    ADVISOR_DOCUMENT_NAMES.map((documentName) => {
      const document = advisor.documents.find((entry) => entry.name === documentName);
      return [documentName, document ? buildAdvisorDocumentUrl(document) : null];
    }),
  ) as Partial<Record<AdvisorDocumentKey, string | null>>;

  const rutDocument = documents.RUT ?? null;

  return {
    id: advisor.id,
    codigoAsesor: advisor.codigoAsesor,
    name: advisor.name,
    cedula: advisor.cedula,
    actividadEconomica: advisor.actividadEconomica,
    productoVender: advisor.productoVender,
    active: advisor.active,
    rutUrl: rutDocument,
    documents,
  };
}

async function buildAdvisorDocumentData(file: File) {
  const bytes = await file.arrayBuffer();
  return {
    url: null,
    fileName: file.name,
    contentType: file.type || "application/octet-stream",
    content: Buffer.from(bytes),
  };
}

async function buildAdvisorDocumentPayload(formData: FormData, key: AdvisorDocumentKey) {
  const uploadedUrl = (formData.get(`document_${key}_URL`) as string | null)?.trim();
  if (uploadedUrl) {
    return {
      name: key,
      url: uploadedUrl,
      fileName: ((formData.get(`document_${key}_FILE_NAME`) as string | null)?.trim() || null),
      contentType: ((formData.get(`document_${key}_CONTENT_TYPE`) as string | null)?.trim() || null),
      content: null,
    };
  }

  const file = formData.get(`document_${key}`) as File | null;
  if (!file?.name) return null;

  return {
    name: key,
    ...(await buildAdvisorDocumentData(file)),
  };
}

function buildAdvisorDocumentAvailabilityMap(
  selectedDocumentNames: string[],
  existingDocumentNames: string[] = [],
) {
  const selectedNames = new Set(selectedDocumentNames);
  const existingNames = new Set(existingDocumentNames);

  return Object.fromEntries(
    REQUIRED_ADVISOR_DOCUMENT_KEYS.map((documentKey) => [
      documentKey,
      selectedNames.has(documentKey) || existingNames.has(documentKey),
    ]),
  ) as Partial<Record<AdvisorDocumentKey, boolean>>;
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
  const allowedRoles = await readAdvisorModuleRoles();
  const auth = await requireUser(allowedRoles);
  if (!auth.ok) return { success: false, error: auth.error, advisors: [] as AdvisorDirectoryItem[] };

  try {
    const advisors = await prisma.user.findMany({
      where: { role: "ASESOR" },
      orderBy: [{ createdAt: "desc" }],
      include: {
        documents: {
          where: { name: { in: [...ADVISOR_DOCUMENT_NAMES] } },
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
      advisors: advisors.map(mapAdvisorDirectoryItem),
    };
  } catch {
    return {
      success: false,
      error: "No se pudo consultar el directorio de asesores",
      advisors: [] as AdvisorDirectoryItem[],
    };
  }
}

export async function toggleAdvisorStatus(advisorId: string) {
  const allowedRoles = await readAdvisorManagementRoles();
  const auth = await requireUser(allowedRoles);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: "ASESOR" },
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
  const allowedRoles = await readAdvisorManagementRoles();
  const auth = await requireUser(allowedRoles);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const advisor = await prisma.user.findFirst({
      where: { id: advisorId, role: "ASESOR" },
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

export async function deleteAdvisorTestRecords() {
  const auth = await requireUser(["ADMIN"]);
  if (!auth.ok) return { success: false, error: auth.error };

  if (process.env.NODE_ENV === "production") {
    return { success: false, error: "Acción no disponible en producción" };
  }

  try {
    const result = await prisma.user.deleteMany({
      where: {
        role: "ASESOR",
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
  const allowedRoles = await readAdvisorManagementRoles();
  const auth = await requireUser(allowedRoles);
  if (!auth.ok) return { success: false, error: auth.error };

  const advisorId = (formData.get("advisorId") as string | null)?.trim() || null;
  const cedula = (formData.get("cedula") as string | null)?.trim();
  const name = (formData.get("name") as string | null)?.trim();
  const actividadEconomica = (formData.get("actividadEconomica") as string | null)?.trim();
  const productoVender = (formData.get("productoVender") as string | null)?.trim();
  const advisorDocuments = await Promise.all(
    ADVISOR_DOCUMENT_DEFINITIONS.map(async ({ key }) => buildAdvisorDocumentPayload(formData, key)),
  );
  const advisorDocumentPayload = advisorDocuments.filter(Boolean) as Array<
    NonNullable<(typeof advisorDocuments)[number]>
  >;

  const fieldValidation = advisorRegistrationSchema.safeParse({
    name,
    cedula,
    actividadEconomica,
    productoVender,
  });

  if (!fieldValidation.success) {
    const flattened = fieldValidation.error.flatten().fieldErrors;
    const firstError =
      flattened.name?.[0] ??
      flattened.cedula?.[0] ??
      flattened.actividadEconomica?.[0] ??
      flattened.productoVender?.[0] ??
      "Todos los campos son requeridos";
    return { success: false, error: firstError };
  }
  const parsedFields = fieldValidation.data;

  try {
    if (advisorId) {
      const existingAdvisor = await prisma.user.findFirst({
        where: { id: advisorId, role: "ASESOR" },
        include: {
          documents: {
            where: { name: { in: [...ADVISOR_DOCUMENT_NAMES] } },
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

      if (!existingAdvisor) {
        return { success: false, error: "Asesor no encontrado" };
      }

      const missingRequiredDocuments = getMissingRequiredAdvisorDocuments(
        buildAdvisorDocumentAvailabilityMap(
          advisorDocumentPayload.map((document) => document.name),
          existingAdvisor.documents.map((document) => document.name),
        ),
      );

      if (missingRequiredDocuments.length > 0) {
        return {
          success: false,
          error: `Debes cargar los documentos obligatorios: ${missingRequiredDocuments
            .map((document) => document.label)
            .join(", ")}`,
        };
      }

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: advisorId },
          data: {
            name: parsedFields.name,
            cedula: parsedFields.cedula,
            actividadEconomica: parsedFields.actividadEconomica,
            productoVender: parsedFields.productoVender,
          },
        });

        for (const documentPayload of advisorDocumentPayload) {
          const currentDocument = await tx.document.findFirst({
            where: { userId: advisorId, name: documentPayload.name },
            orderBy: { createdAt: "desc" },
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
        include: {
          documents: {
            where: { name: { in: [...ADVISOR_DOCUMENT_NAMES] } },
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
        userId: updatedAdvisor.id,
        ...mapAdvisorDirectoryItem(updatedAdvisor),
      };
    }

    const missingRequiredDocuments = getMissingRequiredAdvisorDocuments(
      buildAdvisorDocumentAvailabilityMap(advisorDocumentPayload.map((document) => document.name)),
    );

    if (missingRequiredDocuments.length > 0) {
      return {
        success: false,
        error: `Debes cargar los documentos obligatorios: ${missingRequiredDocuments
          .map((document) => document.label)
          .join(", ")}`,
      };
    }

    let codigoAsesor = "";
    for (let i = 0; i < 8; i += 1) {
      const candidate = generateCodigoAsesor();
      const existing = await prisma.user.findUnique({ where: { codigoAsesor: candidate } });
      if (!existing) {
        codigoAsesor = candidate;
        break;
      }
    }

    if (!codigoAsesor) {
      return { success: false, error: "No se pudo generar un código de asesor único" };
    }

    const email = `${codigoAsesor.toLowerCase()}@advisor.local`;
    const passwordPlain = crypto.randomUUID();
    const passwordHash = await hash(passwordPlain, 10);
    const user = await prisma.user.create({
      data: {
        email,
        name: parsedFields.name,
        password: passwordHash,
        role: "ASESOR",
        codigoAsesor,
        cedula: parsedFields.cedula,
        actividadEconomica: parsedFields.actividadEconomica,
        productoVender: parsedFields.productoVender,
        active: true,
        documents: advisorDocumentPayload.length > 0
          ? {
              create: advisorDocumentPayload,
            }
          : undefined,
      },
      include: {
        documents: {
          where: { name: { in: [...ADVISOR_DOCUMENT_NAMES] } },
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
  } catch {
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
