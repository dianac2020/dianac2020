import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import { CommerceSalesHistory } from "@/components/sales/commerce-sales-history";
import { getCommerceSalesPortalData } from "@/lib/commerce-sales";

function getPageFromSearchParams(rawPage: string | string[] | undefined) {
  const value = Array.isArray(rawPage) ? rawPage[0] : rawPage;
  const page = Number(value);

  if (!Number.isFinite(page) || page < 1) {
    return 1;
  }

  return Math.floor(page);
}

function getSearchParamValue(raw: string | string[] | undefined) {
  if (Array.isArray(raw)) {
    const first = raw[0];
    return first ? first.trim() : first;
  }
  return raw ? raw.trim() : raw;
}

export default async function MySalesPage({
  searchParams,
}: {
  searchParams?:
    | Promise<{ page?: string | string[]; financialEntity?: string | string[] }>
    | { page?: string | string[]; financialEntity?: string | string[] };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role !== "COMERCIO") {
    redirect("/overview");
  }

  const commerceId = typeof user.commerceId === "string" ? user.commerceId.trim() : "";
  if (!commerceId) {
    redirect("/login");
  }

  const resolvedSearchParams = await searchParams;
  const currentPage = getPageFromSearchParams(resolvedSearchParams?.page);
  const financialEntity = getSearchParamValue(resolvedSearchParams?.financialEntity);

  const commerceData = await getCommerceSalesPortalData(commerceId, {
    page: currentPage,
    financialEntity,
  });
  if (!commerceData) {
    redirect("/login");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Mis ventas</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Revise el historial completo de ventas radicadas, soportes y estado operativo del comercio.
        </p>
      </div>

      <CommerceSalesHistory
        sales={commerceData.sales}
        pagination={commerceData.pagination}
        filters={commerceData.filters}
        exportRows={commerceData.exportRows}
        title={`Historial de ${commerceData.commerceName}`}
        description="Consulte la trazabilidad y los soportes cargados para cada venta del comercio."
      />
    </div>
  );
}
