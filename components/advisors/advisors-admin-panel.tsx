"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Search,
  PencilLine,
  Power,
  PowerOff,
  Trash2,
  Eraser,
  FolderOpen,
  ShieldCheck,
} from "lucide-react";
import type { AdvisorDirectoryItem } from "@/lib/advisors";
import {
  deleteAdvisor,
  deleteAdvisorTestRecords,
  type getAdvisorPermissionSelections,
  toggleAdvisorStatus,
  updateAdvisorPermissionSelection,
} from "@/app/actions";
import {
  ADVISOR_DIRECTORY_ACTION_KEY,
  ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY,
  ADVISOR_PERMISSION_ACTION_DEFINITIONS,
  ADVISOR_PERMISSION_ROLE_DEFINITIONS,
  type AdvisorPermissionActionKey,
  type AdvisorPermissionRoleKey,
} from "@/lib/advisor-module";
import { AdvisorRegistrationForm } from "@/components/advisors/advisor-registration-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AdvisorsAdminPanelProps {
  advisors: AdvisorDirectoryItem[];
  loadError?: string | null;
  currentUserRole?: string | null;
  currentUserCanCreateAdvisors?: boolean;
  permissionSelections: Awaited<ReturnType<typeof getAdvisorPermissionSelections>>;
}

export function AdvisorsAdminPanel({
  advisors,
  loadError,
  currentUserRole,
  currentUserCanCreateAdvisors,
  permissionSelections,
}: AdvisorsAdminPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [documentationAdvisor, setDocumentationAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [togglingAdvisorId, setTogglingAdvisorId] = useState<string | null>(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<string | null>(null);
  const [cleaningTests, setCleaningTests] = useState(false);
  const [confirmCleanDialogOpen, setConfirmCleanDialogOpen] = useState(false);
  const [confirmCleanText, setConfirmCleanText] = useState("");
  const [permissionState, setPermissionState] = useState<Record<string, AdvisorPermissionActionKey[]>>(
    () =>
      Object.fromEntries(
        permissionSelections.map((permission) => [permission.role, permission.enabledActionKeys]),
      ),
  );
  const [selectedPermissionRole, setSelectedPermissionRole] = useState<AdvisorPermissionRoleKey>(
    ADVISOR_PERMISSION_ROLE_DEFINITIONS[0].role,
  );
  const [isPending, startTransition] = useTransition();

  const isProduction = process.env.NODE_ENV === "production";
  const canCleanTests = !isProduction && currentUserRole === "ADMIN";
  const canManagePermissions = currentUserRole === "ADMIN";
  const cleanConfirmPhrase = "LIMPIAR PRUEBAS";
  const cleanConfirmOk = confirmCleanText.trim().toUpperCase() === cleanConfirmPhrase;

  useEffect(() => {
    setPermissionState(
      Object.fromEntries(
        permissionSelections.map((permission) => [permission.role, permission.enabledActionKeys]),
      ),
    );
  }, [permissionSelections]);

  const currentUserPermissionKeys = useMemo(() => {
    if (!currentUserRole || currentUserRole === "ADMIN") {
      return [
        ADVISOR_DIRECTORY_ACTION_KEY,
        ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY,
      ] as AdvisorPermissionActionKey[];
    }

    return (permissionState[currentUserRole] ?? []) as AdvisorPermissionActionKey[];
  }, [currentUserRole, permissionState]);

  const canManageAdvisors =
    currentUserRole === "ADMIN" || Boolean(currentUserCanCreateAdvisors);

  const canViewDocumentation =
    currentUserRole === "ADMIN" ||
    Boolean(currentUserCanCreateAdvisors) ||
    currentUserPermissionKeys.includes(ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY);

  const selectedRoleDefinition =
    ADVISOR_PERMISSION_ROLE_DEFINITIONS.find((permission) => permission.role === selectedPermissionRole) ??
    ADVISOR_PERMISSION_ROLE_DEFINITIONS[0];
  const selectedRoleActions = permissionState[selectedRoleDefinition.role] ?? [];

  const selectedRoleSummary = useMemo(
    () =>
      ADVISOR_PERMISSION_ACTION_DEFINITIONS.filter((action) =>
        selectedRoleActions.includes(action.actionKey),
      ),
    [selectedRoleActions],
  );

  const filteredAdvisors = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return advisors;

    return advisors.filter((advisor) => {
      const haystack = [
        advisor.name,
        advisor.cedula ?? "",
        advisor.codigoAsesor ?? "",
        advisor.email ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [advisors, query]);

  function handleEdit(advisor: AdvisorDirectoryItem) {
    setSelectedAdvisor(advisor);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSaved() {
    setSelectedAdvisor(null);
    router.refresh();
  }

  function handleCancelEdit() {
    setSelectedAdvisor(null);
  }

  function handleOpenDocumentation(advisor: AdvisorDirectoryItem) {
    if (!canViewDocumentation) return;
    setDocumentationAdvisor(advisor);
  }

  function handlePermissionChange(
    role: AdvisorPermissionRoleKey,
    actionKey: AdvisorPermissionActionKey,
    enabled: boolean,
  ) {
    if (!canManagePermissions) return;
    const previousActionKeys = permissionState[role] ?? [];
    const nextActionKeys = enabled
      ? Array.from(new Set([...previousActionKeys, actionKey]))
      : previousActionKeys.filter((key) => key !== actionKey);

    setPermissionState((current) => ({ ...current, [role]: nextActionKeys }));
    startTransition(async () => {
      try {
        const response = await updateAdvisorPermissionSelection(role, actionKey, enabled);
        if (!response.success) {
          setPermissionState((current) => ({ ...current, [role]: previousActionKeys }));
          toast.error(response.error || "No se pudo actualizar la matriz de permisos");
          return;
        }

        setPermissionState(
          Object.fromEntries(
            response.selections.map((permission) => [permission.role, permission.enabledActionKeys]),
          ),
        );
        toast.success("Delegacion administrativa actualizada");
        router.refresh();
      } catch {
        setPermissionState((current) => ({ ...current, [role]: previousActionKeys }));
        toast.error("No se pudo actualizar la matriz de permisos");
      }
    });
  }

  function handleToggle(advisorId: string, currentActive: boolean) {
    setTogglingAdvisorId(advisorId);

    startTransition(async () => {
      try {
        const response = await toggleAdvisorStatus(advisorId);
        if (!response.success) {
          toast.error(response.error || "No se pudo actualizar el estado");
          return;
        }

        const nextActive = response.active ?? !currentActive;
        toast.success(nextActive ? "Asesor activado" : "Asesor desactivado");
        setSelectedAdvisor((current) =>
          current?.id === advisorId ? { ...current, active: nextActive } : current,
        );
        router.refresh();
      } catch {
        toast.error("No se pudo actualizar el estado");
      } finally {
        setTogglingAdvisorId(null);
      }
    });
  }

  function handleDelete(advisor: AdvisorDirectoryItem) {
    const confirmed = window.confirm(`Vas a eliminar al asesor ${advisor.name}. Esta accion no se puede deshacer.`);
    if (!confirmed) return;

    setDeletingAdvisorId(advisor.id);

    startTransition(async () => {
      try {
        const response = await deleteAdvisor(advisor.id);
        if (!response.success) {
          toast.error(response.error || "No se pudo eliminar el asesor");
          return;
        }

        if (selectedAdvisor?.id === advisor.id) {
          setSelectedAdvisor(null);
        }
        toast.success("Asesor eliminado");
        router.refresh();
      } catch {
        toast.error("No se pudo eliminar el asesor");
      } finally {
        setDeletingAdvisorId(null);
      }
    });
  }

  function handleDeleteTests() {
    setCleaningTests(true);

    startTransition(async () => {
      try {
        const response = await deleteAdvisorTestRecords();
        if (!response.success) {
          toast.error(response.error || "No se pudieron eliminar los registros de prueba");
          return;
        }

        toast.success(
          response.count && response.count > 0
            ? `Se eliminaron ${response.count} registros de prueba`
            : "No habia registros de prueba para eliminar",
        );
        router.refresh();
      } catch {
        toast.error("No se pudieron eliminar los registros de prueba");
      } finally {
        setCleaningTests(false);
      }
    });
  }

  return (
    <div className="space-y-6">
      {canManageAdvisors ? (
        <AdvisorRegistrationForm
          selectedAdvisor={selectedAdvisor}
          onSaved={handleSaved}
          onCancelEdit={handleCancelEdit}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background">
            <CardTitle className="text-foreground">Acceso en modo solo lectura</CardTitle>
            <CardDescription>
              Tu rol puede consultar el directorio y abrir la documentacion general, pero no crear ni administrar asesores comerciales.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/15 via-background to-background">
          <CardTitle className="text-foreground">Directorio de Asesor Comercial</CardTitle>
          <CardDescription>
            Consulte, edite y administre el estado operativo de los asesores registrados.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          {loadError ? (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
              {loadError}
            </div>
          ) : advisors.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aun no hay asesores comerciales registrados. El primero que guardes aparecera aqui automaticamente.
            </div>
          ) : (
            <>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por código, cédula, nombre o correo"
                    className="h-11 border-border bg-background pl-9"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-sm text-muted-foreground">
                    {filteredAdvisors.length} asesor{filteredAdvisors.length === 1 ? "" : "es"} comercial{filteredAdvisors.length === 1 ? "" : "es"}
                  </div>
                  {canCleanTests ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={cleaningTests}
                      onClick={() => {
                        setConfirmCleanText("");
                        setConfirmCleanDialogOpen(true);
                      }}
                    >
                      <Eraser className="h-4 w-4" />
                      Limpiar pruebas
                    </Button>
                  ) : null}
                </div>
              </div>

              <Dialog open={confirmCleanDialogOpen} onOpenChange={setConfirmCleanDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Confirmar limpieza de pruebas</DialogTitle>
                    <DialogDescription>
                      Esta acción elimina registros de prueba de asesores. Para continuar, escribe{" "}
                      <span className="font-semibold text-foreground">{cleanConfirmPhrase}</span>.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-2">
                    <Input
                      value={confirmCleanText}
                      onChange={(e) => setConfirmCleanText(e.target.value)}
                      placeholder={cleanConfirmPhrase}
                      className="h-11"
                    />
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setConfirmCleanDialogOpen(false)}
                      disabled={cleaningTests}
                    >
                      Cancelar
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={!cleanConfirmOk || cleaningTests}
                      onClick={() => {
                        setConfirmCleanDialogOpen(false);
                        handleDeleteTests();
                      }}
                    >
                      Confirmar y eliminar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog
                open={canViewDocumentation && Boolean(documentationAdvisor)}
                onOpenChange={(open) => {
                  if (!open) setDocumentationAdvisor(null);
                }}
              >
                <DialogContent className="sm:max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Documentación del asesor</DialogTitle>
                    <DialogDescription>
                      Archivos de soporte del asesor comercial {documentationAdvisor?.name ?? ""}.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-4 py-3">
                      <div>
                        <div className="font-medium text-foreground">Cédula del asesor</div>
                        <div className="text-sm text-muted-foreground">
                          {documentationAdvisor?.cedulaDocumentoUrl
                            ? "Documento cargado y disponible para consulta."
                            : "Documento pendiente por cargar."}
                        </div>
                      </div>
                      {documentationAdvisor?.cedulaDocumentoUrl ? (
                        <Button asChild variant="outline" size="sm">
                          <a
                            href={documentationAdvisor.cedulaDocumentoUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Ver documento
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="outline">Pendiente</Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-4 py-3">
                      <div>
                        <div className="font-medium text-foreground">Hoja de vida / CV</div>
                        <div className="text-sm text-muted-foreground">
                          {documentationAdvisor?.hojaVidaUrl
                            ? "Documento cargado y disponible para consulta."
                            : "Documento opcional pendiente por cargar."}
                        </div>
                      </div>
                      {documentationAdvisor?.hojaVidaUrl ? (
                        <Button asChild variant="outline" size="sm">
                          <a href={documentationAdvisor.hojaVidaUrl} target="_blank" rel="noreferrer">
                            Ver documento
                          </a>
                        </Button>
                      ) : (
                        <Badge variant="outline">Pendiente</Badge>
                      )}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {filteredAdvisors.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
                  No se encontraron asesores comerciales con ese criterio de búsqueda.
                </div>
              ) : (
                <>
              <div className="space-y-4 lg:hidden">
                {filteredAdvisors.map((advisor) => {
                  const isSelected = selectedAdvisor?.id === advisor.id;
                  const isToggling = isPending && togglingAdvisorId === advisor.id;
                  const isDeleting = isPending && deletingAdvisorId === advisor.id;

                  return (
                    <div
                      key={advisor.id}
                      className={`rounded-xl border p-4 shadow-sm transition-colors ${
                        isSelected ? "border-primary/40 bg-primary/5" : "border-border bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-mono text-xs text-muted-foreground">
                            {advisor.codigoAsesor ?? "Sin codigo"}
                          </div>
                          <div className="mt-1 font-semibold text-foreground">{advisor.name}</div>
                          <div className="mt-1 text-sm text-muted-foreground">
                            Cedula: {advisor.cedula ?? "No registrada"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Correo: {advisor.email ?? "No registrado"}
                          </div>
                        </div>
                        <StatusBadge active={advisor.active} />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {canManageAdvisors ? (
                          <>
                            {canViewDocumentation ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-[150px] justify-center"
                                onClick={() => handleOpenDocumentation(advisor)}
                              >
                                <FolderOpen className="h-4 w-4" />
                                Ver documentación
                              </Button>
                            ) : null}
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-[110px] justify-center"
                              onClick={() => handleEdit(advisor)}
                            >
                              <PencilLine className="h-4 w-4" />
                              Editar
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className={`w-[110px] justify-center ${
                                advisor.active
                                  ? "border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10"
                                  : "border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                              }`}
                              disabled={isToggling || isDeleting}
                              onClick={() => handleToggle(advisor.id, advisor.active)}
                            >
                              {advisor.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                              {advisor.active ? "Desactivar" : "Activar"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-[110px] justify-center border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              disabled={isDeleting || isToggling}
                              onClick={() => handleDelete(advisor)}
                            >
                              <Trash2 className="h-4 w-4" />
                              Eliminar
                            </Button>
                          </>
                        ) : (
                          <Badge variant="outline">Solo lectura</Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden lg:block">
                <div className="w-full overflow-x-auto">
                  <Table className="min-w-[980px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Código</TableHead>
                        <TableHead>Cédula</TableHead>
                        <TableHead>Nombre</TableHead>
                        <TableHead>Correo</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAdvisors.map((advisor) => {
                        const isSelected = selectedAdvisor?.id === advisor.id;
                        const isToggling = isPending && togglingAdvisorId === advisor.id;
                        const isDeleting = isPending && deletingAdvisorId === advisor.id;

                        return (
                          <TableRow
                            key={advisor.id}
                            className={isSelected ? "bg-primary/5 hover:bg-primary/10" : undefined}
                          >
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {advisor.codigoAsesor ?? "Sin codigo"}
                            </TableCell>
                            <TableCell>{advisor.cedula ?? "No registrada"}</TableCell>
                            <TableCell className="font-medium text-foreground">{advisor.name}</TableCell>
                            <TableCell>{advisor.email ?? "No registrado"}</TableCell>
                            <TableCell>
                              <StatusBadge active={advisor.active} />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col items-end gap-2 lg:flex-row lg:justify-end">
                                {canManageAdvisors ? (
                                  <>
                                    {canViewDocumentation ? (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-[160px] justify-center"
                                        onClick={() => handleOpenDocumentation(advisor)}
                                      >
                                        <FolderOpen className="h-4 w-4" />
                                        Ver documentación
                                      </Button>
                                    ) : null}
                                    <Button variant="outline" size="sm" className="w-[110px] justify-center" onClick={() => handleEdit(advisor)}>
                                      <PencilLine className="h-4 w-4" />
                                      Editar
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className={`w-[110px] justify-center ${
                                        advisor.active
                                          ? "border-amber-300 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-500/40 dark:text-amber-300 dark:hover:bg-amber-500/10"
                                          : "border-emerald-500/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                                      }`}
                                      disabled={isToggling || isDeleting}
                                      onClick={() => handleToggle(advisor.id, advisor.active)}
                                    >
                                      {advisor.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                                      {advisor.active ? "Desactivar" : "Activar"}
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="w-[110px] justify-center border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                      disabled={isDeleting || isToggling}
                                      onClick={() => handleDelete(advisor)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                      Eliminar
                                    </Button>
                                  </>
                                ) : (
                                  <Badge variant="outline">Solo lectura</Badge>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {currentUserRole === "ADMIN" ? (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/10 via-background to-background">
            <CardTitle className="flex items-center gap-2 text-foreground">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Delegación de Funciones Administrativas
            </CardTitle>
            <CardDescription>
              Selecciona un rol y activa solo las funciones administrativas transversales que deban delegarse.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
              <div className="space-y-2">
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Rol delegado
                </div>
                <Select
                  value={selectedRoleDefinition.role}
                  onValueChange={(value) => setSelectedPermissionRole(value as AdvisorPermissionRoleKey)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione un rol" />
                  </SelectTrigger>
                  <SelectContent>
                    {ADVISOR_PERMISSION_ROLE_DEFINITIONS.map((permission) => (
                      <SelectItem key={permission.role} value={permission.role}>
                        {permission.roleLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-xl border border-border bg-muted/20 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-foreground">{selectedRoleDefinition.roleLabel}</div>
                    <p className="text-sm text-muted-foreground">{selectedRoleDefinition.roleDescription}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      selectedRoleActions.length > 0
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-slate-300 bg-slate-50 text-slate-600"
                    }
                  >
                    {selectedRoleActions.length > 0 ? "Delegacion activa" : "Sin delegacion"}
                  </Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {ADVISOR_PERMISSION_ACTION_DEFINITIONS.map((action) => {
                    const checked = selectedRoleActions.includes(action.actionKey);
                    return (
                      <label
                        key={action.actionKey}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                          checked ? "border-primary/30 bg-primary/5" : "border-border bg-background"
                        } ${!canManagePermissions || isPending ? "cursor-default opacity-70" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
                          checked={checked}
                          disabled={!canManagePermissions || isPending}
                          onChange={(event) =>
                            handlePermissionChange(
                              selectedRoleDefinition.role,
                              action.actionKey,
                              event.target.checked,
                            )
                          }
                        />
                        <div className="space-y-1">
                          <div className="text-sm font-medium text-foreground">{action.actionLabel}</div>
                          <p className="text-sm text-muted-foreground">{action.actionDescription}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
                    Admin siempre conserva el control total
                  </Badge>
                  {selectedRoleSummary.length === 0 ? (
                    <Badge variant="outline">No hay delegaciones activas para este rol</Badge>
                  ) : (
                    selectedRoleSummary.map((action) => (
                      <Badge key={action.actionKey} variant="outline">
                        {action.actionLabel}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={
        active
          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
          : "border-slate-500/20 bg-slate-500/10 text-slate-400"
      }
    >
      {active ? "Activo" : "Inactivo"}
    </Badge>
  );
}
