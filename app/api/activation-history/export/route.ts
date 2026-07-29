import * as XLSX from "xlsx";
import { getCurrentUser } from "@/app/auth-actions";
import { formatRedescuentoPercent, COMMERCE_STAGE_COMPLETED } from "@/lib/commerce-flow";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";

function parseBogotaDateStart(value: string | null) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00-05:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function parseBogotaDateEnd(value: string | null) {
  if (!value) return null;
  const date = new Date(`${value}T23:59:59.999-05:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function buildFileName(format: "xlsx" | "csv") {
  const dateLabel = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replace(/\//g, "-");

  return `historial-activados-${dateLabel}.${format === "csv" ? "csv" : "xlsx"}`;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("No autorizado", { status: 401 });
  }

  if (!["ADMIN", "GESTOR_FINANCIERO"].includes(user.role)) {
    return new Response("Acceso denegado", { status: 403 });
  }

  const requestUrl = new URL(request.url);
  const query = requestUrl.searchParams.get("q")?.trim() || "";
  const from = requestUrl.searchParams.get("from");
  const to = requestUrl.searchParams.get("to");
  const formatParam = requestUrl.searchParams.get("format")?.toLowerCase();
  const format: "xlsx" | "csv" = formatParam === "csv" ? "csv" : "xlsx";

  const fromDate = parseBogotaDateStart(from);
  const toDate = parseBogotaDateEnd(to);

  const where = {
    onboardingStep: COMMERCE_STAGE_COMPLETED,
    status: "ACTIVE" as const,
    activatedAt: {
      not: null,
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    },
    contractUrl: {
      not: null,
    },
    ...(query
      ? {
          OR: [
            { commerceCode: { contains: query } },
            { businessName: { contains: query } },
            { nit: { contains: query } },
          ],
        }
      : {}),
  };

  const items = await prisma.commerce.findMany({
    where,
    select: {
      commerceCode: true,
      businessName: true,
      nit: true,
      activatedAt: true,
      redescuentoPct: true,
      contractSignedIp: true,
    },
    orderBy: {
      activatedAt: "desc",
    },
  });

  const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const exportRows = items.map((item) => ({
    "Código de Comercio": item.commerceCode || "Pendiente de código",
    "Nombre del Comercio": item.businessName,
    NIT: item.nit,
    "Fecha de Activación": item.activatedAt ? dateTimeFormatter.format(item.activatedAt) : "—",
    "Porcentaje de Redescuento": formatRedescuentoPercent(Number(item.redescuentoPct)),
    "IP de Firma": item.contractSignedIp?.trim() || "—",
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  worksheet["!cols"] = [
    { wch: 22 },
    { wch: 38 },
    { wch: 18 },
    { wch: 24 },
    { wch: 26 },
    { wch: 22 },
  ];

  const fileName = buildFileName(format);

  if (format === "csv") {
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const bytes = new TextEncoder().encode(csv);
    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Activados");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Uint8Array;
  const underlying = buffer.buffer as ArrayBuffer;
  const arrayBuffer = underlying.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);

  return new Response(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
    },
  });
}
