"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAdvisor } from "@/app/actions";

type Result =
  | null
  | {
      codigoAsesor: string;
      rutUrl: string | null;
    };

export function AdvisorRegistrationForm() {
  const [loading, setLoading] = useState(false);
  const [cedula, setCedula] = useState("");
  const [nombre, setNombre] = useState("");
  const [actividadEconomica, setActividadEconomica] = useState("");
  const [productoVender, setProductoVender] = useState("");
  const [rutFileName, setRutFileName] = useState<string | null>(null);
  const [result, setResult] = useState<Result>(null);
  const [formKey, setFormKey] = useState(0);

  const canSubmit = useMemo(() => {
    return (
      cedula.trim().length > 0 &&
      nombre.trim().length > 0 &&
      actividadEconomica.trim().length > 0 &&
      productoVender.trim().length > 0
    );
  }, [actividadEconomica, cedula, nombre, productoVender]);

  const locked = Boolean(result);
  const submitDisabled = loading || locked || !canSubmit;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSubmit) {
      toast.error("Completa todos los campos obligatorios");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const response = await createAdvisor(formData);
      if (!response.success) {
        toast.error(response.error || "No se pudo registrar el asesor");
        return;
      }

      setResult({ codigoAsesor: response.codigoAsesor || "—", rutUrl: response.rutUrl ?? null });
      toast.success("Asesor registrado correctamente");
    } catch {
      toast.error("No se pudo registrar el asesor");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setCedula("");
    setNombre("");
    setActividadEconomica("");
    setProductoVender("");
    setRutFileName(null);
    setResult(null);
    setFormKey((v) => v + 1);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background">
          <CardTitle className="text-foreground">Registro de Asesores</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form key={formKey} onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cedula">Cédula</Label>
                <Input
                  id="cedula"
                  name="cedula"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="Ej. 1012345678"
                  className="h-11"
                  disabled={loading || locked}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nombre">Nombre</Label>
                <Input
                  id="nombre"
                  name="name"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Nombre completo"
                  className="h-11"
                  disabled={loading || locked}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="actividad">Actividad Económica</Label>
              <Input
                id="actividad"
                name="actividadEconomica"
                value={actividadEconomica}
                onChange={(e) => setActividadEconomica(e.target.value)}
                placeholder="Ej. Comercio al por menor"
                className="h-11"
                disabled={loading || locked}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="producto">Producto a Vender</Label>
              <Input
                id="producto"
                name="productoVender"
                value={productoVender}
                onChange={(e) => setProductoVender(e.target.value)}
                placeholder="Ej. Línea blanca / Televisores"
                className="h-11"
                disabled={loading || locked}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="rut">Documentos (RUT)</Label>
              <Input
                id="rut"
                name="rut"
                type="file"
                accept="application/pdf,image/*"
                className="h-11"
                disabled={loading || locked}
                onChange={(e) => setRutFileName(e.target.files?.[0]?.name ?? null)}
              />
              <div className="text-xs text-muted-foreground">
                {rutFileName ? `Archivo seleccionado: ${rutFileName}` : "Adjunta el RUT en PDF o imagen (opcional)"}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Button type="submit" className="w-full h-11 sm:col-span-2" disabled={submitDisabled}>
                {loading ? "Guardando..." : locked ? "Asesor guardado" : "Guardar asesor"}
              </Button>
              {locked && (
                <Button type="button" variant="outline" className="w-full h-11 sm:col-span-2" onClick={handleReset}>
                  Registrar otro asesor
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-foreground">Resultado</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {!result ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Guarda el formulario para generar el Código de Asesor automáticamente.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="text-sm text-muted-foreground">Código de Asesor</div>
                <div className="mt-1 font-mono text-lg text-foreground">{result.codigoAsesor}</div>
              </div>
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="text-sm text-muted-foreground">Documento RUT</div>
                <div className="mt-1 font-mono text-sm text-foreground break-all">
                  {result.rutUrl ?? "No adjuntado"}
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                Este registro crea un asesor (usuario) y genera un código único para su gestión.
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
