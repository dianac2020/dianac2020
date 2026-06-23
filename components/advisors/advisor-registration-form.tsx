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

  const canSubmit = useMemo(() => {
    return (
      cedula.trim().length > 0 &&
      nombre.trim().length > 0 &&
      actividadEconomica.trim().length > 0 &&
      productoVender.trim().length > 0
    );
  }, [actividadEconomica, cedula, nombre, productoVender]);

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

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background">
          <CardTitle className="text-foreground">Registro de Asesores</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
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
                onChange={(e) => setRutFileName(e.target.files?.[0]?.name ?? null)}
              />
              <div className="text-xs text-muted-foreground">
                {rutFileName ? `Archivo seleccionado: ${rutFileName}` : "Adjunta el RUT en PDF o imagen (opcional)"}
              </div>
            </div>

            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? "Guardando..." : "Guardar asesor"}
            </Button>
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
                Este registro es una simulación local. En el siguiente bloque se conectará con Prisma y persistencia en SQLite.
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
