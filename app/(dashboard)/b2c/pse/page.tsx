import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { PseCheckout } from "@/components/b2c/pse-checkout";

export default async function PsePage({
  searchParams,
}: {
  searchParams: Promise<{ installmentId?: string }>;
}) {
  if (process.env.NODE_ENV === "production") {
    redirect("/overview");
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OPERADOR", "COMERCIO", "CLIENTE"].includes(user.role)) redirect("/overview");

  const { installmentId } = await searchParams;
  if (!installmentId) redirect("/b2c");

  const installment = await prisma.installment.findUnique({
    where: { id: installmentId },
    include: { loan: true },
  });
  if (!installment) redirect("/b2c");

  if (user.role === "CLIENTE") {
    if (!user.clientId || installment.loan.clientId !== user.clientId) redirect("/b2c");
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Pago PSE</h2>
      <PseCheckout installmentId={installment.id} amount={Number(installment.total)} />
    </div>
  );
}

