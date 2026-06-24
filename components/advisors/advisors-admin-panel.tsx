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
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface AdvisorsAdminPanelProps {
  advisors: AdvisorDirectoryItem[];
  loadError?: string | null;
}

export function AdvisorsAdminPanel({
  advisors,
  loadError,
}: AdvisorsAdminPanelProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedAdvisor, setSelectedAdvisor] = useState<AdvisorDirectoryItem | null>(null);
  const [togglingAdvisorId, setTogglingAdvisorId] = useState<string | null>(null);
  const [deletingAdvisorId, setDeletingAdvisorId] = useState<string | null>(null);
  const [cleaningTests, setCleaningTests] = useState(false);
  const [isPending, startTransition] = useTransition();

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

  function handleToggle(advisor: AdvisorDirectoryItem) {
    setTogglingAdvisorId(advisor.id);

    startTransition(async () => {
      try {
        const response = await toggleAdvisorStatus(advisor.id);
        if (!response.success) {
          toast.error(response.error || "No se pudo actualizar el estado");
          return;
        }

        const nextActive = response.active ?? advisor.active;
        toast.success(nextActive ? "Asesor activado" : "Asesor desactivado");
        if (selectedAdvisor?.id === advisor.id) {
          setSelectedAdvisor({ ...advisor, active: nextActive });
        }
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
    const confirmed = window.confirm("Se eliminaran los registros de prueba Diana 1, Diana 3 y Diana 4. Deseas continuar?");
    if (!confirmed) return;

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
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={cleaningTests}
                    onClick={handleDeleteTests}
                  >
                    <Eraser className="h-4 w-4" />
                    Limpiar pruebas
                  </Button>
                </div>
              </div>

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
                        <Button variant="outline" size="sm" onClick={() => handleEdit(advisor)}>
                          <PencilLine className="h-4 w-4" />
                          Editar
                        </Button>
                        <Button
                          variant={advisor.active ? "destructive" : "secondary"}
                          size="sm"
                          disabled={isToggling || isDeleting}
                          onClick={() => handleToggle(advisor)}
                        >
                          {advisor.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                          {advisor.active ? "Desactivar" : "Activar"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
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
                <Table>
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
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleEdit(advisor)}>
                                <PencilLine className="h-4 w-4" />
                                Editar
                              </Button>
                              <Button
                                variant={advisor.active ? "destructive" : "secondary"}
                                size="sm"
                                disabled={isToggling || isDeleting}
                                onClick={() => handleToggle(advisor)}
                              >
                                {advisor.active ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                                {advisor.active ? "Desactivar" : "Activar"}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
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
