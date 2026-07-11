import { redirect } from "next/navigation";
import { getCurrentUser } from "@/app/auth-actions";
import { isAdvisorRole } from "@/lib/role-access";

export default async function DashboardAliasPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role === "OFICIAL_CUMPLIMIENTO") {
    redirect("/overview");
  }

  if (user.role === "ALIADO_AVANTI") {
    redirect("/avanti/dashboard");
  }

  if (user.role === "GESTOR_FINANCIERO") {
    redirect("/contracts");
  }

  if (user.role === "COMERCIO") {
    redirect("/sales");
  }

  if (isAdvisorRole(user.role)) {
    redirect("/overview");
  }

  redirect("/overview");
}
