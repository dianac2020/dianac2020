"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { AdvisorDirectoryItem } from "@/lib/advisors";
import { ADVISOR_DOCUMENT_DEFINITIONS, type AdvisorDocumentKey } from "@/lib/advisor-module";
import {
  advisorRegistrationSchema,
  buildAdvisorDocumentAvailability,
  getMissingRequiredAdvisorDocuments,
} from "@/lib/advisor-validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAdvisor } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";

type Result =
  | null
  | {
      codigoAsesor: string;
      rutUrl: string | null;
      documents: Partial<Record<AdvisorDocumentKey, string | null>>;
    };

interface AdvisorRegistrationFormProps {
  selectedAdvisor?: AdvisorDirectoryItem | null;
  onSaved?: () => void;
  onCancelEdit?: () => void;
}

function normalizeAdvisorFolderSegment(value: string) {
  return value.trim().replace(/[^\dA-Za-z-]+/g, "_");
}

export function AdvisorRegistrationForm({
  selectedAdvisor = null,
  onSaved,
  onCancelEdit,
}: AdvisorRegistrationFormProps) {
  const [loading, setLoading] = useState(false);
  const [cedula, setCedula] = useState("");
  const [nombre, setNombre] = useState("");
  const [actividadEconomica, setActividadEconomica] = useState("");
  const [productoVender, setProductoVender] = useState("");
  const [documentFileNames, setDocumentFileNames] = useState<Partial<Record<AdvisorDocumentKey, string>>>({});
  const [result, setResult] = useState<Result>(null);
  const [formKey, setFormKey] = useState(0);
  const [locked, setLocked] = useState(false);
  const [lastSubmittedMode, setLastSubmittedMode] = useState<"create" | "edit" | null>(null);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const isEditing = Boolean(selectedAdvisor);

  const fieldValidation = useMemo(
    () =>
      advisorRegistrationSchema.safeParse({
        name: nombre,
        cedula,
        actividadEconomica,
        productoVender,
      }),
    [actividadEconomica, cedula, nombre, productoVender],
  );

  const fieldErrors = useMemo(() => {
    if (fieldValidation.success) return {};

    const flattened = fieldValidation.error.flatten().fieldErrors;
    return {
      name: flattened.name?.[0],
      cedula: flattened.cedula?.[0],
      actividadEconomica: flattened.actividadEconomica?.[0],
      productoVender: flattened.productoVender?.[0],
    };
  }, [fieldValidation]);

  const documentAvailability = useMemo(
    () => buildAdvisorDocumentAvailability(documentFileNames, selectedAdvisor?.documents),
    [documentFileNames, selectedAdvisor?.documents],
  );
  const missingRequiredDocuments = useMemo(
    () => getMissingRequiredAdvisorDocuments(documentAvailability),
    [documentAvailability],
  );

  const canSubmit = fieldValidation.success && missingRequiredDocuments.length === 0;

  const submitDisabled = loading || locked || !canSubmit;

  useEffect(() => {
    if (!selectedAdvisor) return;

    setCedula(selectedAdvisor.cedula ?? "");
    setNombre(selectedAdvisor.name);
    setActividadEconomica(selectedAdvisor.actividadEconomica ?? "");
    setProductoVender(selectedAdvisor.productoVender ?? "");
    setDocumentFileNames({});
    setResult({
      codigoAsesor: selectedAdvisor.codigoAsesor ?? "—",
      rutUrl: selectedAdvisor.rutUrl ?? null,
      documents: selectedAdvisor.documents ?? {},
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
        ...missingRequiredDocuments.map((document) => `Falta cargar ${document.label}`),
      ];
      toast.error(
        missingMessages[0] || "Completa todos los campos obligatorios y carga los documentos requeridos",
      );
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData(e.currentTarget);
      const folderBase = selectedAdvisor?.codigoAsesor || normalizeAdvisorFolderSegment(cedula);

      for (const document of ADVISOR_DOCUMENT_DEFINITIONS) {
        const file = formData.get(`document_${document.key}`) as File | null;
        if (!file?.name) {
          continue;
        }

        const upload = await uploadFileToS3(file, `advisors/${folderBase}/${document.key}`);
        formData.set(`document_${document.key}_URL`, upload.url);
        formData.set(`document_${document.key}_FILE_NAME`, upload.fileName);
        formData.set(`document_${document.key}_CONTENT_TYPE`, upload.contentType);
        formData.delete(`document_${document.key}`);
      }

      const response = await createAdvisor(formData);
      if (!response.success) {
        toast.error(response.error || "No se pudo registrar el asesor");
        return;
      }
      const advisorResponse = response as typeof response & {
        codigoAsesor: string | null;
        rutUrl: string | null;
        documents: Partial<Record<AdvisorDocumentKey, string | null>>;
        mode: "updated" | "created";
      };

      setResult({
        codigoAsesor: advisorResponse.codigoAsesor || "—",
        rutUrl: advisorResponse.rutUrl ?? null,
        documents: advisorResponse.documents ?? {},
      });
      setLocked(true);
      setLastSubmittedMode(advisorResponse.mode === "updated" ? "edit" : "create");
      toast.success(advisorResponse.mode === "updated" ? "Asesor actualizado correctamente" : "Asesor registrado correctamente");
      if ("warning" in advisorResponse && typeof advisorResponse.warning === "string" && advisorResponse.warning) {
        toast.warning(advisorResponse.warning);
      }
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
    setActividadEconomica("");
    setProductoVender("");
    setDocumentFileNames({});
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
                <Label htmlFor="nombre">Nombre</Label>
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
              <Label htmlFor="actividad">Actividad Económica</Label>
              <Input
                id="actividad"
                name="actividadEconomica"
                value={actividadEconomica}
                onChange={(e) => setActividadEconomica(e.target.value)}
                placeholder="Ej. Comercio al por menor"
                className={`h-11 ${submitAttempted && fieldErrors.actividadEconomica ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                disabled={loading || locked}
                required
                aria-invalid={submitAttempted && Boolean(fieldErrors.actividadEconomica)}
              />
              {submitAttempted && fieldErrors.actividadEconomica ? (
                <p className="text-xs text-destructive">{fieldErrors.actividadEconomica}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="producto">Producto a Vender</Label>
              <Input
                id="producto"
                name="productoVender"
                value={productoVender}
                onChange={(e) => setProductoVender(e.target.value)}
                placeholder="Ej. Línea blanca / Televisores"
                className={`h-11 ${submitAttempted && fieldErrors.productoVender ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                disabled={loading || locked}
                required
                aria-invalid={submitAttempted && Boolean(fieldErrors.productoVender)}
              />
              {submitAttempted && fieldErrors.productoVender ? (
                <p className="text-xs text-destructive">{fieldErrors.productoVender}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label className="text-base">Documentación Comercio</Label>
              <div className="grid gap-4 md:grid-cols-2">
                {ADVISOR_DOCUMENT_DEFINITIONS.map((document) => {
                  const isOptional = "optional" in document && document.optional;
                  const isMissingRequired = !isOptional && !documentAvailability[document.key];

                  return (
                  <div
                    key={document.key}
                    className={`space-y-2 rounded-lg border bg-muted/20 p-3 ${
                      submitAttempted && isMissingRequired ? "border-destructive/60" : "border-border"
                    }`}
                  >
                    <Label htmlFor={`document_${document.key}`}>
                      {document.label}
                      {isOptional ? " (Opcional)" : " *"}
                    </Label>
                    <Input
                      id={`document_${document.key}`}
                      name={`document_${document.key}`}
                      type="file"
                      accept="application/pdf,image/*"
                      className={`h-11 ${submitAttempted && isMissingRequired ? "border-destructive focus-visible:ring-destructive/20" : ""}`}
                      disabled={loading || locked}
                      required={!isEditing && !isOptional}
                      aria-invalid={submitAttempted && isMissingRequired}
                      onChange={(e) =>
                        setDocumentFileNames((current) => ({
                          ...current,
                          [document.key]: e.target.files?.[0]?.name ?? "",
                        }))
                      }
                    />
                    <div className="text-xs text-muted-foreground">
                      {documentFileNames[document.key]
                        ? `Archivo seleccionado: ${documentFileNames[document.key]}`
                        : selectedAdvisor?.documents?.[document.key]
                          ? "Ya existe un archivo cargado para este documento"
                          : "Carga PDF o imagen del expediente comercial"}
                    </div>
                    {submitAttempted && isMissingRequired ? (
                      <p className="text-xs text-destructive">Este documento es obligatorio para guardar el asesor.</p>
                    ) : null}
                  </div>
                )})}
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
                    {missingRequiredDocuments.map((document) => (
                      <li key={document.key}>Falta cargar {document.label}</li>
                    ))}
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
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="text-sm text-muted-foreground">Documentación Comercio</div>
                <div className="mt-3 space-y-2">
                  {ADVISOR_DOCUMENT_DEFINITIONS.map((document) => (
                    <div key={document.key} className="flex items-center justify-between gap-3 text-sm">
                      <span className="text-foreground">
                        {document.label}
                        {"optional" in document && document.optional ? " (Opcional)" : ""}
                      </span>
                      <span className="text-muted-foreground">
                        {result.documents[document.key] ? "Disponible" : "Pendiente"}
                      </span>
                    </div>
                  ))}
                </div>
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
