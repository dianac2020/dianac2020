import { getCurrentUser } from "@/app/auth-actions";
import { getAdvisorDirectory, getAdvisorPermissionSelections } from "@/app/actions";
import { isAdvisorRole } from "@/lib/role-access";
import { redirect } from "next/navigation";
import { AdvisorsAdminPanel } from "@/components/advisors/advisors-admin-panel";

export default async function AdvisorsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const canAccessAdvisorModule = user.role === "ADMIN" || (isAdvisorRole(user.role) && user.canCreateAdvisors === true);
  if (!canAccessAdvisorModule) {
    redirect("/overview");
  }

  const directoryResponse = await getAdvisorDirectory();
  const permissionSelections = await getAdvisorPermissionSelections();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Asesor Comercial</h2>
        <p className="text-muted-foreground">
          Registro y administración operativa de asesores comerciales.
        </p>
      </div>
      <AdvisorsAdminPanel
        advisors={directoryResponse.advisors}
        loadError={directoryResponse.success ? null : directoryResponse.error}
        currentUserRole={user.role}
        currentUserCanCreateAdvisors={user.canCreateAdvisors === true}
        permissionSelections={permissionSelections}
      />
    </div>
  );
}
