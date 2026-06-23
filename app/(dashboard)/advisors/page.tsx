import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { AdvisorRegistrationForm } from "@/components/advisors/advisor-registration-form";

export default async function AdvisorsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OFICIAL_CUMPLIMIENTO", "OPERADOR", "GESTOR_VANTI"].includes(user.role)) {
    redirect("/overview");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Asesores</h2>
        <p className="text-muted-foreground">
          Registro de asesores, generación automática de código y adjunto opcional de RUT.
        </p>
      </div>
      <AdvisorRegistrationForm />
    </div>
  );
}
