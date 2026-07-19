import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { CustomerPortal } from "@/components/b2c/customer-portal";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export default async function B2CPage() {
  if (process.env.NODE_ENV === "production") {
    redirect("/overview");
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OPERADOR", "COMERCIO", "CLIENTE"].includes(user.role)) redirect("/overview");

  type ClientWithPortfolio = Prisma.ClientGetPayload<{
    include: {
      loans: { include: { installments: true } };
      creditChecks: true;
    };
  }>;

  let clientRecord: ClientWithPortfolio | null = null;
  if (user.role === "CLIENTE") {
    const clientId = user.clientId ?? "";
    if (!clientId) redirect("/login");
    clientRecord = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        loans: {
          include: { installments: { orderBy: { number: "asc" } } },
          orderBy: { createdAt: "desc" },
        },
        creditChecks: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Portal Cliente</h2>
      <CustomerPortal
        mode={user.role === "CLIENTE" ? "self" : "lookup"}
        initialPortfolio={
          user.role === "CLIENTE" && clientRecord
            ? {
                success: true,
                client: {
                  id: clientRecord.id,
                  cc: clientRecord.cc,
                  fullName: clientRecord.fullName,
                  creditLimit: clientRecord.creditLimit ? Number(clientRecord.creditLimit) : null,
                  creditChecks: clientRecord.creditChecks.map((c) => ({
                    id: c.id,
                    score: c.score,
                    hasDefaults: c.hasDefaults,
                    decision: c.decision,
                    approvedLimit: c.approvedLimit ? Number(c.approvedLimit) : null,
                    createdAt: c.createdAt.toISOString(),
                  })),
                  loans: clientRecord.loans.map((l) => ({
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
              }
            : null
        }
      />
    </div>
  );
}
