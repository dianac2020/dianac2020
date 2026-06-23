import prisma from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { UserDialog } from "@/components/users/user-dialog";
import { getCurrentUser } from "@/app/auth-actions";
import { getDisplayUserName, getRoleLabel } from "@/lib/ui-copy";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function UsersPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser || currentUser.role !== 'ADMIN') {
    redirect('/overview');
  }

  const users = await prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "OPERADOR", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI", "COMERCIO"] },
    },
    orderBy: { name: 'asc' },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">Usuarios</h2>
          <p className="text-muted-foreground">
            Cuentas internas del panel. Los asesores se gestionan en{" "}
            <Link href="/advisors" className="text-primary hover:underline">
              Asesores
            </Link>
            .
          </p>
        </div>
        <UserDialog />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Directorio de usuarios</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="sm:hidden space-y-3">
            {users.map((user) => (
              <div key={user.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">
                      {getDisplayUserName(user.name, user.role)}
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground truncate">{user.email}</div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      user.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                      user.role === 'OPERADOR' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      user.role === 'OFICIAL_CUMPLIMIENTO' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                      user.role === 'GESTOR_VANTI' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                      'bg-slate-50 text-slate-700 border-slate-200'
                    }
                  >
                    {getRoleLabel(user.role)}
                  </Badge>
                </div>
                <div className="mt-3 text-xs text-muted-foreground font-mono">
                  ID: {user.id.substring(0, 12)}...
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto w-full">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>ID</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{getDisplayUserName(user.name, user.role)}</TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={
                        user.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                        user.role === 'OPERADOR' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                        user.role === 'OFICIAL_CUMPLIMIENTO' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                        user.role === 'GESTOR_VANTI' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                        'bg-slate-50 text-slate-700 border-slate-200'
                      }>
                        {getRoleLabel(user.role)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground font-mono">{user.id.substring(0, 8)}...</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
