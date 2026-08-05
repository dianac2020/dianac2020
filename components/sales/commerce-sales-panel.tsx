import { SaleForm } from "@/components/sales/sale-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CommerceSale } from "@/lib/commerce-sales";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function CommerceSalesPanel({
  commerceName,
  commerceId,
  commerceFinancialEntity,
  commerces,
  sales,
}: {
  commerceName: string;
  commerceId: string;
  commerceFinancialEntity: string;
  commerces?: Array<{ id: string; businessName: string; financialEntity?: string | null }>;
  sales: CommerceSale[];
}) {
  const now = new Date();
  const currentMonthSales = sales.filter((sale) => {
    const saleDate = new Date(sale.createdAt);
    return saleDate.getUTCFullYear() === now.getUTCFullYear() && saleDate.getUTCMonth() === now.getUTCMonth();
  });
  const monthlySalesCount = currentMonthSales.length;
  const monthlyAmount = currentMonthSales.reduce((sum, sale) => sum + sale.saleValue, 0);
  const portfolioPending = sales
    .filter((sale) => !["Pagada", "Pago registrado / Conciliado"].includes(sale.paymentStatus))
    .reduce((sum, sale) => sum + sale.saleValue, 0);

  return (
    <div className="space-y-6">
      <Card className="border-primary/15 bg-gradient-to-br from-primary/5 via-background to-background">
        <CardContent className="space-y-5 p-6">
          <div className="space-y-3">
            <Badge variant="secondary">Comercio aliado</Badge>
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">Portal de Comercio Aliado</h2>
              <p className="mt-1 text-lg font-medium text-foreground">
                {commerceName.trim() ? `Bienvenido, ${commerceName}` : "Bienvenido a tu Portal"}
              </p>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Radique ventas y cargue soportes obligatorios de manera segura desde este panel.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Ventas del Mes</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-3xl font-bold text-foreground">{monthlySalesCount}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Monto Acumulado</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-foreground">{formatCurrency(monthlyAmount)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Pendiente por recibir</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="text-2xl font-bold text-amber-600">{formatCurrency(portfolioPending)}</div>
                <p className="mt-1 text-xs text-muted-foreground">Saldo pendiente por recibir del portafolio</p>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <SaleForm
        role="COMERCIO"
        commerceId={commerceId}
        commerceFinancialEntity={commerceFinancialEntity}
        commerces={commerces ?? []}
      />
    </div>
  );
}
