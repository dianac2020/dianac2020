import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import { SaleForm } from "@/components/sales/sale-form";
import { COMMERCE_STATUS_ACTIVE } from "@/lib/commerce-flow";

export default async function NewSalePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    redirect("/sales");
  }

  const commerces = await prisma.commerce.findMany({
    where: {
      status: COMMERCE_STATUS_ACTIVE,
    },
    select: {
      id: true,
      businessName: true,
      financialEntity: true,
    },
    orderBy: {
      businessName: "asc",
    },
  });

  const commerceOptions = commerces.map((commerce) => ({
    id: commerce.id,
    businessName: commerce.businessName,
    financialEntity: commerce.financialEntity,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Radicar nueva venta</h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Seleccione el comercio y diligencie los datos del cliente y soportes obligatorios.
        </p>
      </div>
      <SaleForm role="ADMIN" commerces={commerceOptions} />
    </div>
  );
}

