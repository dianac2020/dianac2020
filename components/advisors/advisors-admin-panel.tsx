"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
  Eye,
  KeyRound,
} from "lucide-react";
import type { AdvisorDirectoryItem, AdvisorPerformanceSummaryItem } from "@/lib/advisors";
import {
  deleteAdvisor,
  deleteAdvisorTestRecords,
  type getAdvisorPermissionSelections,
  resetAdvisorPassword,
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

type AdvisorTabKey = "list" | "register";

interface AdvisorsAdminPanelProps {
  advisors: AdvisorDirectoryItem[];
  advisorPerformanceRows: AdvisorPerformanceSummaryItem[];
  loadError?: string | null;
  currentUserRole?: string | null;
  currentUserCanCreateAdvisors?: boolean;
  permissionSelections: Awaited<ReturnType<typeof getAdvisorPermissionSelections>>;
  initialTab?: AdvisorTabKey;
}

export function AdvisorsAdminPanel({
  advisors,
  advisorPerformanceRows,
  loadError,
  currentUserRole,
  currentUserCanCreateAdvisors,
  permissionSelections,
  initialTab = "list",
}: AdvisorsAdminPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [documentationAdvisor, setDocumentationAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [detailAdvisor, setDetailAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [togglingAdvisorId, setTogglingAdvisorId] = useState<string | null>(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<string | null>(null);
  const [resettingAdvisorId, setResettingAdvisorId] = useState<string | null>(null);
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
  const [activeTab, setActiveTab] = useState<AdvisorTabKey>(initialTab);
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

  const advisorCommissionRows = useMemo(() => advisorPerformanceRows, [advisorPerformanceRows]);

  const filteredCommissionRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return advisorCommissionRows;

    return advisorCommissionRows.filter(({ advisor }) => {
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
  }, [advisorCommissionRows, query]);

  const hasCommissionData = advisorCommissionRows.length > 0 && advisorCommissionRows.some((row) => row.totalSales > 0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  function updateTabInUrl(tab: AdvisorTabKey) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set("tab", tab);
    const queryString = params.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  function handleTabChange(tab: AdvisorTabKey) {
    setActiveTab(tab);
    updateTabInUrl(tab);
  }

  function handleEdit(advisor: AdvisorDirectoryItem) {
    setSelectedAdvisor(advisor);
    setActiveTab("register");
    updateTabInUrl("register");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSaved() {
    setSelectedAdvisor(null);
    setActiveTab("list");
    updateTabInUrl("list");
    router.refresh();
  }

  function handleCancelEdit() {
    setSelectedAdvisor(null);
    setActiveTab("list");
    updateTabInUrl("list");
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

  function handleResetPassword(advisor: AdvisorDirectoryItem) {
    const confirmed = window.confirm(
      `Vas a restablecer la contraseña del asesor ${advisor.name}. Esto permite ingresar con la contraseña operativa estándar.`,
    );
    if (!confirmed) return;

    setResettingAdvisorId(advisor.id);
    startTransition(async () => {
      try {
        const response = await resetAdvisorPassword(advisor.id);
        if (!response.success) {
          toast.error(response.error || "No se pudo restablecer la contraseña del asesor");
          return;
        }
        toast.success("Contraseña restablecida correctamente");
        router.refresh();
      } catch {
        toast.error("No se pudo restablecer la contraseña del asesor");
      } finally {
        setResettingAdvisorId(null);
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
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/20 p-2">
        <Button
          type="button"
          variant={activeTab === "list" ? "default" : "ghost"}
          className="h-10"
          onClick={() => handleTabChange("list")}
        >
          Lista de Asesores y Comisiones
        </Button>
        {canManageAdvisors ? (
          <Button
            type="button"
            variant={activeTab === "register" ? "default" : "ghost"}
            className="h-10"
            onClick={() => handleTabChange("register")}
          >
            Registrar Nuevo Asesor
          </Button>
        ) : null}
      </div>

      {activeTab === "list" ? (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/15 via-background to-background">
            <CardTitle className="text-foreground">Lista de Asesores y Comisiones</CardTitle>
            <CardDescription>
              Vista ejecutiva del desempeño comercial del equipo, con ventas y comisiones generadas por asesor.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {loadError ? (
              <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                {loadError}
              </div>
            ) : advisorCommissionRows.length === 0 ? (
              <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
                No hay asesores comerciales registrados en el sistema.
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="relative w-full max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Buscar por nombre, cédula, código o correo"
                      className="h-11 border-border bg-background pl-9"
                    />
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {filteredCommissionRows.length} asesor{filteredCommissionRows.length === 1 ? "" : "es"} en la vista actual
                  </div>
                </div>

                <Dialog open={Boolean(detailAdvisor)} onOpenChange={(open) => !open && setDetailAdvisor(null)}>
                  <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                      <DialogTitle>Detalle comercial del asesor</DialogTitle>
                      <DialogDescription>
                        Resumen ejecutivo de ventas, comercios y comisiones del asesor seleccionado.
                      </DialogDescription>
                    </DialogHeader>
                    {detailAdvisor ? (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {(() => {
                          const summary = advisorCommissionRows.find((row) => row.advisor.id === detailAdvisor.id);
                          if (!summary) return null;

                          return (
                            <>
                              <div className="rounded-xl border border-border bg-muted/20 p-4">
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">Nombre asesor</div>
                                <div className="mt-1 text-base font-semibold text-foreground">{summary.advisor.name}</div>
                              </div>
                              <div className="rounded-xl border border-border bg-muted/20 p-4">
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">Estado</div>
                                <div className="mt-1 text-base font-semibold text-foreground">{summary.status}</div>
                              </div>
                              <div className="rounded-xl border border-border bg-muted/20 p-4">
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">Comercios vinculados</div>
                                <div className="mt-1 text-2xl font-bold text-foreground">{summary.linkedCommerces}</div>
                              </div>
                              <div className="rounded-xl border border-border bg-muted/20 p-4">
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">Total ventas</div>
                                <div className="mt-1 text-2xl font-bold text-foreground">
                                  {formatCurrency(summary.totalSales)}
                                </div>
                              </div>
                              <div className="rounded-xl border border-border bg-muted/20 p-4 sm:col-span-2">
                                <div className="text-xs uppercase tracking-wide text-muted-foreground">Comisiones generadas</div>
                                <div className="mt-1 text-2xl font-bold text-primary">
                                  {formatCurrency(summary.generatedCommissions)}
                                </div>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    ) : null}
                  </DialogContent>
                </Dialog>

                {filteredCommissionRows.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
                    No se encontraron asesores comerciales con ese criterio de búsqueda.
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <Table className="min-w-[1800px] table-fixed">
                      <TableHeader>
                        <TableRow>
                          <TableHead className="align-middle text-center w-[140px]">Código</TableHead>
                          <TableHead className="align-middle text-left w-[280px]">Nombre Asesor</TableHead>
                          <TableHead className="align-middle text-left w-[300px]">Correo</TableHead>
                          <TableHead className="align-middle text-center w-[190px]">Comercios Vinculados</TableHead>
                          <TableHead className="align-middle text-center w-[190px]">Total Ventas ($)</TableHead>
                          <TableHead className="align-middle text-center w-[210px]">Comisiones Generadas ($)</TableHead>
                          <TableHead className="align-middle text-center w-[140px]">Estado</TableHead>
                          <TableHead className="align-middle text-center w-[330px]">Acciones</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCommissionRows.map((row) => (
                          <TableRow key={row.advisor.id}>
                            <TableCell className="align-middle text-center whitespace-nowrap text-sm text-muted-foreground">
                              {row.advisor.codigoAsesor ?? "Sin codigo"}
                            </TableCell>
                            <TableCell className="align-middle text-left text-sm font-medium text-foreground">
                              <div className="truncate" title={row.advisor.name}>{row.advisor.name}</div>
                            </TableCell>
                            <TableCell className="align-middle text-left text-sm text-muted-foreground">
                              <div className="truncate" title={row.advisor.email ?? ""}>{row.advisor.email ?? "Sin correo"}</div>
                            </TableCell>
                            <TableCell className="align-middle text-center font-semibold text-foreground">{row.linkedCommerces}</TableCell>
                            <TableCell className="align-middle text-center font-medium text-foreground whitespace-nowrap">{formatCurrency(row.totalSales)}</TableCell>
                            <TableCell className="align-middle text-center font-medium text-primary whitespace-nowrap">{formatCurrency(row.generatedCommissions)}</TableCell>
                            <TableCell className="align-middle">
                              <div className="flex items-center justify-center">
                                <CommissionStatusBadge status={row.status} active={row.advisor.active} />
                              </div>
                            </TableCell>
                            <TableCell className="align-middle">
                              <div className="flex items-center justify-center gap-2">
                                {canManageAdvisors ? (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleResetPassword(row.advisor)}
                                    disabled={resettingAdvisorId === row.advisor.id || isPending}
                                  >
                                    <KeyRound className="h-4 w-4 shrink-0" />
                                    Restablecer
                                  </Button>
                                ) : null}
                                <Button variant="outline" size="sm" onClick={() => setDetailAdvisor(row.advisor)}>
                                  <Eye className="h-4 w-4 shrink-0" />
                                  Ver Detalle
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : canManageAdvisors ? (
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

      {currentUserRole === "ADMIN" && activeTab === "list" ? (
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
            <div className="grid gap-4 lg:grid-cols-[minmax(220px,250px)_minmax(0,1fr)] lg:items-start">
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

function formatCurrency(value: number) {
  return value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });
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

function CommissionStatusBadge({ status, active }: { status: string; active: boolean }) {
  const tone = !active
    ? "border-slate-300 bg-slate-50 text-slate-600"
    : status === "Sin ventas"
      ? "border-amber-300 bg-amber-50 text-amber-700"
      : "border-sky-300 bg-sky-50 text-sky-700";

  return (
    <Badge variant="outline" className={tone}>
      {active ? status : "Inactivo"}
    </Badge>
  );
}
