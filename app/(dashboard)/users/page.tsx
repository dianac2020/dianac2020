import { getCurrentUser } from "@/app/auth-actions";
import { getInternalUsers } from "@/app/actions";
import { InternalUsersAdmin } from "@/components/users/internal-users-admin";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser || currentUser.role !== 'ADMIN') {
    redirect('/overview');
  }

  const usersResult = await getInternalUsers();

  return (
    usersResult.success ? (
      <InternalUsersAdmin users={usersResult.users} />
    ) : (
      <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
        {usersResult.error || "No se pudo cargar el directorio de usuarios internos"}
      </div>
    )
  );
}
