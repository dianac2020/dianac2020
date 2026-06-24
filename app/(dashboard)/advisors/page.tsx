import { getCurrentUser } from "@/app/auth-actions";
import { getAdvisorDirectory } from "@/app/actions";
import { redirect } from "next/navigation";
import { AdvisorsAdminPanel } from "@/components/advisors/advisors-admin-panel";

export default async function AdvisorsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!["ADMIN", "OFICIAL_CUMPLIMIENTO", "OPERADOR", "GESTOR_VANTI"].includes(user.role)) {
    redirect("/overview");
  }

  const directoryResponse = await getAdvisorDirectory();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Asesores</h2>
        <p className="text-muted-foreground">
          Registro, administracion de estado y consulta documental de asesores.
        </p>
      </div>
      <AdvisorsAdminPanel
        advisors={directoryResponse.advisors}
        loadError={directoryResponse.success ? null : directoryResponse.error}
        currentUserRole={user.role}
      />
    </div>
  );
}
