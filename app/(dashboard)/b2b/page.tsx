import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { ExpressCreditForm } from "@/components/b2b/express-credit-form";

export default async function B2BPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OPERADOR", "COMERCIO"].includes(user.role)) redirect("/overview");

  const commerces =
    user.role === "ADMIN" || user.role === "OPERADOR"
      ? await prisma.commerce.findMany({ orderBy: { businessName: "asc" } })
      : [];

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">
        Originación (Solicitud Express)
      </h2>
      <ExpressCreditForm
        role={user.role}
        commerceId={user.commerceId ?? undefined}
        commerces={commerces.map((commerce) => ({
          id: commerce.id,
          businessName: commerce.businessName,
        }))}
      />
    </div>
  );
}
