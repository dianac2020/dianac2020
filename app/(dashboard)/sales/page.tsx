import prisma from "@/lib/prisma";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { SaleForm } from "@/components/sales/sale-form";

export default async function SalesPage({
  searchParams,
}: {
  searchParams?: { gps?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "COMERCIO", "OPERADOR"].includes(user.role)) {
    redirect("/overview");
  }

  const gpsFilter = searchParams?.gps === "1";

  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
  });

  const commerces =
    user.role === "ADMIN"
      ? await prisma.commerce.findMany({
          where: { status: "APPROVED" },
          orderBy: { businessName: "asc" },
        })
      : [];

  const sales = await prisma.sale.findMany({
    take: 20,
    where: gpsFilter
      ? {
          evidences: {
            some: {
              type: "PRODUCT_DELIVERY_PHOTO",
              gpsLat: { not: null },
              gpsLong: { not: null },
            },
          },
        }
      : undefined,
    include: {
      commerce: true,
      client: true,
      product: true,
      evidences: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">Ventas</h2>
          {gpsFilter && <Badge variant="secondary">Con GPS</Badge>}
        </div>
        {gpsFilter && (
          <Link href="/sales" className="text-sm font-medium text-primary hover:underline">
            Ver todas
          </Link>
        )}
      </div>

      {(user.role === "ADMIN" || user.role === "COMERCIO") && (
        <SaleForm
          role={user.role}
          commerceId={user.commerceId ?? undefined}
          products={products.map((p) => ({ id: p.id, name: p.name, requiresSerial: p.requiresSerial }))}
          commerces={commerces.map((c) => ({ id: c.id, businessName: c.businessName }))}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Últimas ventas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="sm:hidden space-y-3">
            {sales.map((s) => {
              const gps = s.evidences?.some(
                (e) => e.type === "PRODUCT_DELIVERY_PHOTO" && e.gpsLat != null && e.gpsLong != null
              );
              const dateLabel = new Date(s.createdAt).toLocaleString();
              const valueLabel = `$${Number(s.saleValue).toLocaleString("es-CO")}`;
              return (
                <div key={s.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm text-muted-foreground">{dateLabel}</div>
                      <div className="mt-1 font-semibold text-foreground truncate">{s.commerce?.businessName || "—"}</div>
                    </div>
                    <div className="shrink-0 text-sm font-semibold text-foreground">{valueLabel}</div>
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">Cliente</div>
                      <div className="truncate text-foreground">{s.client?.fullName || "—"}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs text-muted-foreground">Producto</div>
                      <div className="truncate text-foreground">{s.product?.name || "—"}</div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge
                      variant={gps ? "default" : "outline"}
                      className={gps ? "bg-emerald-600 hover:bg-emerald-700" : "text-muted-foreground"}
                    >
                      GPS: {gps ? "OK" : "Falta"}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto w-full">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Comercio</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Evidencia GPS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((s) => {
                  const gps = s.evidences?.some(
                    (e) => e.type === "PRODUCT_DELIVERY_PHOTO" && e.gpsLat != null && e.gpsLong != null
                  );
                  return (
                    <TableRow key={s.id}>
                      <TableCell className="whitespace-nowrap">{new Date(s.createdAt).toLocaleString()}</TableCell>
                      <TableCell className="font-medium whitespace-nowrap">{s.commerce?.businessName}</TableCell>
                      <TableCell className="whitespace-nowrap">{s.client?.fullName}</TableCell>
                      <TableCell className="whitespace-nowrap">{s.product?.name}</TableCell>
                      <TableCell className="whitespace-nowrap">${Number(s.saleValue).toLocaleString("es-CO")}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge
                          variant={gps ? "default" : "outline"}
                          className={gps ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                        >
                          {gps ? "OK" : "Falta"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
