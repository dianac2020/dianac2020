"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Power, PowerOff } from "lucide-react";
import { toast } from "sonner";
import { toggleInternalUserStatus } from "@/app/actions";
import type { InternalUserDirectoryItem } from "@/lib/internal-users";
import { getRoleLabel } from "@/lib/ui-copy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserDialog } from "@/components/users/user-dialog";

interface InternalUsersAdminProps {
  users: InternalUserDirectoryItem[];
}

function getRoleBadgeClass(role: string) {
  switch (role) {
    case "ADMIN":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "OPERADOR":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "ASESOR_COMERCIAL":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "ALIADO_AVANTI":
      return "bg-cyan-50 text-cyan-800 border-cyan-200";
    case "OFICIAL_CUMPLIMIENTO":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "GESTOR_FINANCIERO":
      return "bg-sky-50 text-sky-800 border-sky-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}

export function InternalUsersAdmin({ users }: InternalUsersAdminProps) {
  const router = useRouter();
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function refreshDirectory() {
    router.refresh();
  }

  function handleToggle(userId: string, userName: string) {
    setTogglingUserId(userId);

    startTransition(async () => {
      try {
        const response = await toggleInternalUserStatus(userId);
        if (!response.success) {
          toast.error(response.error || "No se pudo actualizar el estado");
          return;
        }

        const label = userName || ("name" in response ? (response.name as string) : "Usuario");
        toast.success(response.active ? `${label} activado` : `${label} desactivado`);
        router.refresh();
      } catch {
        toast.error("No se pudo actualizar el estado");
      } finally {
        setTogglingUserId(null);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">Usuarios</h2>
          <p className="text-muted-foreground">
            Directorio de personal interno. Solo se permiten los perfiles oficiales del sistema.
          </p>
        </div>
        <UserDialog onSaved={refreshDirectory} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Directorio de usuarios internos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="lg:hidden space-y-3">
            {users.map((user) => {
              const isToggling = isPending && togglingUserId === user.id;

              return (
                <div key={user.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">{user.name}</div>
                      <div className="mt-1 text-sm text-muted-foreground truncate">{user.email}</div>
                    </div>
                    <Badge variant="outline" className={getRoleBadgeClass(user.role)}>
                      {getRoleLabel(user.role)}
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={user.active ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600" : "border-slate-500/20 bg-slate-500/10 text-slate-500"}
                    >
                      {user.active ? "Activo" : "Inactivo"}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <UserDialog user={user} onSaved={refreshDirectory} triggerClassName="w-[110px] justify-center" />
                    <Button
                      variant="outline"
                      size="sm"
                      className={
                        user.active
                          ? "w-[110px] justify-center border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10"
                          : "w-[110px] justify-center border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                      }
                      disabled={isToggling}
                      onClick={() => handleToggle(user.id, user.name)}
                    >
                      {user.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                      {user.active ? "Desactivar" : "Activar"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden lg:block">
            <div className="w-full overflow-x-auto">
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Rol</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => {
                    const isToggling = isPending && togglingUserId === user.id;

                    return (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.name}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getRoleBadgeClass(user.role)}>
                            {getRoleLabel(user.role)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={user.active ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600" : "border-slate-500/20 bg-slate-500/10 text-slate-500"}
                          >
                            {user.active ? "Activo" : "Inactivo"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-end gap-2 lg:flex-row lg:justify-end">
                            <UserDialog user={user} onSaved={refreshDirectory} triggerClassName="w-[110px] justify-center" />
                            <Button
                              variant="outline"
                              size="sm"
                              className={
                                user.active
                                  ? "w-[110px] justify-center border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10"
                                  : "w-[110px] justify-center border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                              }
                              disabled={isToggling}
                              onClick={() => handleToggle(user.id, user.name)}
                            >
                              {user.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                              {user.active ? "Desactivar" : "Activar"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
