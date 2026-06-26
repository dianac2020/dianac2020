"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Search, Eye, PencilLine, Power, PowerOff, Trash2, Eraser } from "lucide-react";
import type { AdvisorDirectoryItem } from "@/lib/advisors";
import { deleteAdvisor, deleteAdvisorTestRecords, toggleAdvisorStatus } from "@/app/actions";
import { AdvisorRegistrationForm } from "@/components/advisors/advisor-registration-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AdvisorsAdminPanelProps {
  advisors: AdvisorDirectoryItem[];
  loadError?: string | null;
  currentUserRole?: string | null;
}

export function AdvisorsAdminPanel({
  advisors,
  loadError,
  currentUserRole,
}: AdvisorsAdminPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [togglingAdvisorId, setTogglingAdvisorId] = useState<string | null>(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<string | null>(null);
  const [cleaningTests, setCleaningTests] = useState(false);
  const [confirmCleanDialogOpen, setConfirmCleanDialogOpen] = useState(false);
  const [confirmCleanText, setConfirmCleanText] = useState("");
  const [isPending, startTransition] = useTransition();

  const isProduction = process.env.NODE_ENV === "production";
  const canCleanTests = !isProduction && currentUserRole === "ADMIN";
  const cleanConfirmPhrase = "LIMPIAR PRUEBAS";
  const cleanConfirmOk = confirmCleanText.trim().toUpperCase() === cleanConfirmPhrase;

  const filteredAdvisors = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return advisors;

    return advisors.filter((advisor) => {
      const haystack = [
        advisor.name,
        advisor.cedula ?? "",
        advisor.codigoAsesor ?? "",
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
      <AdvisorRegistrationForm
        selectedAdvisor={selectedAdvisor}
        onSaved={handleSaved}
        onCancelEdit={handleCancelEdit}
      />

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/15 via-background to-background">
          <CardTitle className="text-foreground">Directorio de Asesores</CardTitle>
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
              Aun no hay asesores registrados. El primer asesor que guardes aparecera aqui automaticamente.
            </div>
          ) : (
            <>
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por nombre, cédula o código"
                    className="h-11 border-border bg-background pl-9"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-sm text-muted-foreground">
                    {filteredAdvisors.length} asesor{filteredAdvisors.length === 1 ? "" : "es"}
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

              {filteredAdvisors.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
                  No se encontraron asesores con ese criterio de búsqueda.
                </div>
              ) : (
                <>
              <div className="space-y-4 md:hidden">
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
                            Producto: {advisor.productoVender ?? "No definido"}
                          </div>
                        </div>
                        <StatusBadge active={advisor.active} />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {advisor.rutUrl ? (
                          <Button asChild variant="outline" size="sm">
                            <a href={advisor.rutUrl} target="_blank" rel="noreferrer">
                              <Eye className="h-4 w-4" />
                              Ver RUT
                            </a>
                          </Button>
                        ) : (
                          <span className="text-sm text-muted-foreground">No adjunto</span>
                        )}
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
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block">
                <div className="w-full overflow-x-auto">
                  <Table className="min-w-[1080px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Codigo</TableHead>
                        <TableHead>Nombre completo</TableHead>
                        <TableHead>Cedula</TableHead>
                        <TableHead>Producto a vender</TableHead>
                        <TableHead>Documento RUT</TableHead>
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
                            <TableCell className="font-medium text-foreground">{advisor.name}</TableCell>
                            <TableCell>{advisor.cedula ?? "No registrada"}</TableCell>
                            <TableCell>{advisor.productoVender ?? "No definido"}</TableCell>
                            <TableCell>
                              {advisor.rutUrl ? (
                                <Button asChild variant="outline" size="sm">
                                  <a href={advisor.rutUrl} target="_blank" rel="noreferrer">
                                    <Eye className="h-4 w-4" />
                                    Ver RUT
                                  </a>
                                </Button>
                              ) : (
                                <span className="text-sm text-muted-foreground">No adjunto</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <StatusBadge active={advisor.active} />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col items-end gap-2 lg:flex-row lg:justify-end">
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
