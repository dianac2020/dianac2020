"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { AdvisorDirectoryItem } from "@/lib/advisors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAdvisor } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import { advisorRegistrationSchema } from "@/lib/advisor-validation";

type Result =
  | null
  | {
      codigoAsesor: string;
    };

interface AdvisorRegistrationFormProps {
  selectedAdvisor?: AdvisorDirectoryItem | null;
  onSaved?: () => void;
  onCancelEdit?: () => void;
}

export function AdvisorRegistrationForm({
  selectedAdvisor = null,
  onSaved,
  onCancelEdit,
}: AdvisorRegistrationFormProps) {
  const [loading, setLoading] = useState(false);
  const [cedula, setCedula] = useState("");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [direccionResidencia, setDireccionResidencia] = useState("");
  const [cedulaDocumentoName, setCedulaDocumentoName] = useState("");
  const [hojaVidaName, setHojaVidaName] = useState("");
  const [result, setResult] = useState<Result>(null);
  const [formKey, setFormKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [lastSubmittedMode, setLastSubmittedMode] = useState<"create" | "edit" | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const isEditing = Boolean(selectedAdvisor);

  const hasExistingCedulaDocumento = Boolean(selectedAdvisor?.cedulaDocumentoUrl);

  const fieldValidation = useMemo(
    () =>
      advisorRegistrationSchema.safeParse({
        cedula,
        name: nombre,
        email: correo,
        direccionResidencia,
      }),
    [cedula, correo, direccionResidencia, nombre],
  );

  const fieldErrors = useMemo(() => {
    if (fieldValidation.success) {
      return {
        name: null,
        cedula: null,
        email: null,
        direccionResidencia: null,
      };
    }

    const flattened = fieldValidation.error.flatten().fieldErrors;
    return {
      name: flattened.name?.[0] ?? null,
      cedula: flattened.cedula?.[0] ?? null,
      email: flattened.email?.[0] ?? null,
      direccionResidencia: flattened.direccionResidencia?.[0] ?? null,
    };
  }, [fieldValidation]);

  const missingCedulaDocumento = !hasExistingCedulaDocumento && !cedulaDocumentoName;
  const canSubmit = Object.values(fieldErrors).every((value) => !value) && !missingCedulaDocumento;

  const submitDisabled = loading || locked || !canSubmit;

  useEffect(() => {
    if (!selectedAdvisor) return;

    setCedula(selectedAdvisor.cedula ?? "");
    setNombre(selectedAdvisor.name);
    setCorreo(selectedAdvisor.email ?? "");
    setDireccionResidencia(selectedAdvisor.direccionResidencia ?? "");
    setCedulaDocumentoName("");
    setHojaVidaName("");
    setResult({
      codigoAsesor: selectedAdvisor.codigoAsesor ?? "—",
    });
    setSubmitAttempted(false);
    setLocked(false);
    setLastSubmittedMode(null);
    setFormKey((value) => value + 1);
  }, [selectedAdvisor]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!canSubmit) {
      const missingMessages = [
        ...Object.values(fieldErrors).filter(Boolean),
        missingCedulaDocumento ? "Debe adjuntar la cédula del asesor" : null,
      ];
      toast.error(
        missingMessages.filter(Boolean)[0] || "Completa todos los campos obligatorios",
      );
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const folderBase = selectedAdvisor?.codigoAsesor || cedula.trim();

      const cedulaFile = formData.get("advisorDoc_ASESOR_CEDULA") as File | null;
      if (cedulaFile?.name) {
        const upload = await uploadFileToS3(cedulaFile, `advisors/${folderBase}/personal/cedula`);
        formData.set("advisorDoc_ASESOR_CEDULA_URL", upload.url);
        formData.set("advisorDoc_ASESOR_CEDULA_FILE_NAME", upload.fileName);
        formData.set("advisorDoc_ASESOR_CEDULA_CONTENT_TYPE", upload.contentType);
      }
      formData.delete("advisorDoc_ASESOR_CEDULA");

      const hojaVidaFile = formData.get("advisorDoc_ASESOR_HOJA_VIDA") as File | null;
      if (hojaVidaFile?.name) {
        const upload = await uploadFileToS3(hojaVidaFile, `advisors/${folderBase}/personal/hoja_vida`);
        formData.set("advisorDoc_ASESOR_HOJA_VIDA_URL", upload.url);
        formData.set("advisorDoc_ASESOR_HOJA_VIDA_FILE_NAME", upload.fileName);
        formData.set("advisorDoc_ASESOR_HOJA_VIDA_CONTENT_TYPE", upload.contentType);
      }
      formData.delete("advisorDoc_ASESOR_HOJA_VIDA");

      const response = await createAdvisor(formData);
      if (!response.success) {
        toast.error(response.error || "No se pudo registrar el asesor");
        return;
      }
      const advisorResponse = response as typeof response & {
        codigoAsesor: string | null;
        mode: "updated" | "created";
      };

      setResult({
        codigoAsesor: advisorResponse.codigoAsesor || "—",
      });
      setLocked(true);
      setLastSubmittedMode(advisorResponse.mode === "updated" ? "edit" : "create");
      toast.success(advisorResponse.mode === "updated" ? "Asesor actualizado correctamente" : "Asesor registrado correctamente");
      onSaved?.();
    } catch {
      toast.error("No se pudo registrar el asesor");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setCedula("");
    setNombre("");
    setCorreo("");
    setDireccionResidencia("");
    setCedulaDocumentoName("");
    setHojaVidaName("");
    setSubmitAttempted(false);
    setResult(null);
    setLocked(false);
    setLastSubmittedMode(null);
    setFormKey((v) => v + 1);
    onCancelEdit?.();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-primary/20 via-background to-background">
          <CardTitle className="text-foreground">
            {isEditing ? "Editar Asesor Comercial" : "Registro de Asesor Comercial"}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form key={formKey} onSubmit={handleSubmit} className="space-y-5">
            <input type="hidden" name="advisorId" value={selectedAdvisor?.id ?? ""} />
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cedula">Cédula</Label>
                <Input
                  id="cedula"
                  name="cedula"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="Ej. 1012345678"
                  className={`h-11 ${submitAttempted && fieldErrors.cedula ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                  disabled={loading || locked}
                  required
                  aria-invalid={submitAttempted && Boolean(fieldErrors.cedula)}
                />
                {submitAttempted && fieldErrors.cedula ? (
                  <p className="text-xs text-destructive">{fieldErrors.cedula}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="nombre">Nombre Completo</Label>
                <Input
                  id="nombre"
                  name="name"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Nombre completo"
                  className={`h-11 ${submitAttempted && fieldErrors.name ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                  disabled={loading || locked}
                  required
                  aria-invalid={submitAttempted && Boolean(fieldErrors.name)}
                />
                {submitAttempted && fieldErrors.name ? (
                  <p className="text-xs text-destructive">{fieldErrors.name}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="correo">Correo Electrónico</Label>
              <Input
                id="correo"
                name="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="usuario@dominio.com"
                className={`h-11 ${submitAttempted && fieldErrors.email ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                disabled={loading || locked}
                required
                aria-invalid={submitAttempted && Boolean(fieldErrors.email)}
              />
              <p className="text-xs text-muted-foreground">
                Se admite cualquier dominio válido, incluyendo Gmail, Hotmail o correos corporativos.
              </p>
              {submitAttempted && fieldErrors.email ? (
                <p className="text-xs text-destructive">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="direccionResidencia">Dirección de Residencia</Label>
              <Input
                id="direccionResidencia"
                name="direccionResidencia"
                value={direccionResidencia}
                onChange={(e) => setDireccionResidencia(e.target.value)}
                placeholder="Dirección completa"
                className={`h-11 ${
                  submitAttempted && fieldErrors.direccionResidencia
                    ? "border-destructive focus-visible:ring-destructive/20"
                    : ""
                }`}
                disabled={loading || locked}
                required
                aria-invalid={submitAttempted && Boolean(fieldErrors.direccionResidencia)}
              />
              {submitAttempted && fieldErrors.direccionResidencia ? (
                <p className="text-xs text-destructive">{fieldErrors.direccionResidencia}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label className="text-base">Documentación del Asesor</Label>
              <div className="grid gap-4 md:grid-cols-2">
                <div
                  className={`space-y-2 rounded-lg border bg-muted/20 p-3 ${
                    submitAttempted && missingCedulaDocumento ? "border-destructive/60" : "border-border"
                  }`}
                >
                  <Label htmlFor="advisorDoc_ASESOR_CEDULA">Adjuntar Cédula del Asesor *</Label>
                  <Input
                    id="advisorDoc_ASESOR_CEDULA"
                    name="advisorDoc_ASESOR_CEDULA"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    className={`h-11 ${submitAttempted && missingCedulaDocumento ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                    disabled={loading || locked}
                    required={!hasExistingCedulaDocumento}
                    aria-invalid={submitAttempted && missingCedulaDocumento}
                    onChange={(e) => setCedulaDocumentoName(e.target.files?.[0]?.name ?? "")}
                  />
                  <div className="text-xs text-muted-foreground">
                    {cedulaDocumentoName
                      ? `Archivo seleccionado: ${cedulaDocumentoName}`
                      : hasExistingCedulaDocumento
                        ? "Ya existe una cédula cargada para este asesor"
                        : "Carga PDF, PNG o JPG"}
                  </div>
                  {submitAttempted && missingCedulaDocumento ? (
                    <p className="text-xs text-destructive">Debe adjuntar la cédula del asesor para guardar.</p>
                  ) : null}
                </div>

                <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                  <Label htmlFor="advisorDoc_ASESOR_HOJA_VIDA">Adjuntar Hoja de Vida / CV (Opcional)</Label>
                  <Input
                    id="advisorDoc_ASESOR_HOJA_VIDA"
                    name="advisorDoc_ASESOR_HOJA_VIDA"
                    type="file"
                    accept="application/pdf"
                    className="h-11"
                    disabled={loading || locked}
                    onChange={(e) => setHojaVidaName(e.target.files?.[0]?.name ?? "")}
                  />
                  <div className="text-xs text-muted-foreground">
                    {hojaVidaName ? `Archivo seleccionado: ${hojaVidaName}` : "Carga PDF si aplica"}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {!locked && !canSubmit ? (
                <div className="sm:col-span-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                  <p className="font-medium">Faltan requisitos obligatorios para habilitar el guardado.</p>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {Object.values(fieldErrors)
                      .filter(Boolean)
                      .map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    {missingCedulaDocumento ? <li>Debe adjuntar la cédula del asesor</li> : null}
                  </ul>
                </div>
              ) : null}
              <Button type="submit" className="w-full h-11 sm:col-span-2" disabled={submitDisabled}>
                {loading
                  ? isEditing
                    ? "Actualizando..."
                    : "Guardando..."
                  : locked
                    ? lastSubmittedMode === "edit"
                      ? "Asesor actualizado"
                      : "Asesor guardado"
                    : isEditing
                      ? "Actualizar asesor"
                      : "Guardar asesor"}
              </Button>
              {isEditing && !locked && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full h-11 sm:col-span-2"
                  onClick={handleReset}
                >
                  Cancelar edicion
                </Button>
              )}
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
              {isEditing
                ? "Edita los datos del asesor y guarda los cambios para actualizar el directorio."
                : "Guarda el formulario para generar el Código de Asesor automaticamente."}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="text-sm text-muted-foreground">Código de Asesor Comercial</div>
                <div className="mt-1 font-mono text-lg text-foreground">{result.codigoAsesor}</div>
              </div>
              <div className="text-sm text-muted-foreground">
                {locked
                  ? lastSubmittedMode === "edit"
                    ? "Los cambios quedaron guardados y el directorio se actualiza automaticamente."
                    : "El nuevo asesor comercial ya quedo disponible en el directorio inferior."
                  : "Este registro crea un asesor comercial (usuario) y genera un codigo unico para su gestion."}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
