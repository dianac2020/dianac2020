import { getCurrentUser } from "@/app/auth-actions";
import { getAdvisorDirectory, getAdvisorPerformanceSummary, getAdvisorPermissionSelections } from "@/app/actions";
import { isAdvisorRole, isStandardAdvisor } from "@/lib/role-access";
import { redirect } from "next/navigation";
import { AdvisorsAdminPanel } from "@/components/advisors/advisors-admin-panel";

export default async function AdvisorsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (isStandardAdvisor(user)) redirect("/commerces");
  const canAccessAdvisorModule = user.role === "ADMIN" || (isAdvisorRole(user.role) && user.canCreateAdvisors === true);
  if (!canAccessAdvisorModule) {
    redirect("/overview");
  }

  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const initialTab = resolvedSearchParams?.tab === "register" ? "register" : "list";

  const [directoryResponse, performanceResponse, permissionSelections] = await Promise.all([
    getAdvisorDirectory(),
    getAdvisorPerformanceSummary(),
    getAdvisorPermissionSelections(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Directorio y Registro de Asesores</h2>
        <p className="text-muted-foreground">
          Gestione el directorio y el registro operativo de asesores comerciales.
        </p>
      </div>
      <AdvisorsAdminPanel
        advisors={directoryResponse.advisors}
        loadError={
          directoryResponse.success
            ? performanceResponse.success
              ? null
              : performanceResponse.error
            : directoryResponse.error
        }
        currentUserRole={user.role}
        currentUserCanCreateAdvisors={user.canCreateAdvisors === true}
        permissionSelections={permissionSelections}
        initialTab={initialTab}
        advisorPerformanceRows={performanceResponse.advisors}
      />
    </div>
  );
}
