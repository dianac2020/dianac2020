'use client'

import { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { createCommerce } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ADVISOR_RADICATION_DOCUMENTS,
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  buildAdvisorCommerceUploadFolder,
  COMMERCE_REDESCUENTO_OPTIONS,
} from "@/lib/commerce-flow";
import { uploadFileToS3 } from "@/lib/upload-to-s3";

type FormState = {
  advisorCode: string;
  businessName: string;
  nit: string;
  legalRepresentative: string;
  legalRepEmail: string;
  businessLine: string;
  productToSell: string;
  redescuentoPct: string;
};

const EMPTY_FORM: FormState = {
  advisorCode: "",
  businessName: "",
  nit: "",
  legalRepresentative: "",
  legalRepEmail: "",
  businessLine: "",
  productToSell: "",
  redescuentoPct: COMMERCE_REDESCUENTO_OPTIONS[0]?.value ?? "0.01",
};

export function AdvisorCommerceOnboardingDialog({
  currentUserId,
  currentAdvisorCode,
}: {
  currentUserId: string;
  currentAdvisorCode?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    advisorCode: currentAdvisorCode?.trim() ?? "",
  }));
  const [files, setFiles] = useState<Record<string, File | null>>({});

  const missingFields = useMemo(() => {
    const missing: string[] = [];
    if (!form.advisorCode.trim()) missing.push("Codigo de Asesor");
    if (!form.businessName.trim()) missing.push("Razon Social");
    if (!form.nit.trim()) missing.push("NIT / Cedula");
    if (!form.legalRepresentative.trim()) missing.push("Nombre del Representante Legal");
    if (!form.legalRepEmail.trim()) missing.push("Correo Electronico del Representante Legal");
    if (!form.businessLine.trim()) missing.push("Actividad Economica");
    if (!form.productToSell.trim()) missing.push("Producto a Vender");
    return missing;
  }, [form]);

  const missingDocuments = useMemo(
    () => ADVISOR_RADICATION_DOCUMENTS.filter((document) => !files[document.key]),
    [files],
  );

  const canSubmit = missingFields.length === 0 && missingDocuments.length === 0 && !loading;

  function resetState() {
    setForm({
      ...EMPTY_FORM,
      advisorCode: currentAdvisorCode?.trim() ?? "",
    });
    setFiles({});
    setLoading(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit) {
      const pending = [
        ...missingFields,
        ...missingDocuments.map((document) => document.label),
      ];
      toast.error(`Faltan requisitos obligatorios: ${pending.join(", ")}`);
      return;
    }

    setLoading(true);
    try {
      const uploadFolder = buildAdvisorCommerceUploadFolder(
        currentUserId,
        form.advisorCode,
        form.nit,
      );

      const uploads = await Promise.all(
        ADVISOR_RADICATION_DOCUMENTS.map(async (document) => {
          const file = files[document.key];
          if (!file) {
            throw new Error(`Falta cargar ${document.label}`);
          }

          const upload = await uploadFileToS3(file, `${uploadFolder}/${document.key}`);
          return {
            key: document.key,
            url: upload.url,
          };
        }),
      );

      const optionalUploads = await Promise.all(
        ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map(async (document) => {
          const file = files[document.key];
          if (!file) {
            return null;
          }

          const upload = await uploadFileToS3(file, `${uploadFolder}/${document.key}`);
          return {
            key: document.key,
            url: upload.url,
          };
        }),
      );

      const submission = new FormData();
      submission.set("advisorCode", form.advisorCode.trim());
      submission.set("nit", form.nit.trim());
      submission.set("businessName", form.businessName.trim());
      submission.set("legalRepresentative", form.legalRepresentative.trim());
      submission.set("legalRep", form.legalRepresentative.trim());
      submission.set("legalRepEmail", form.legalRepEmail.trim());
      submission.set("businessLine", form.businessLine.trim());
      submission.set("redescuentoPct", form.redescuentoPct);
      submission.set("productToSell", form.productToSell.trim());

      for (const upload of uploads) {
        submission.set(`${upload.key}_URL`, upload.url);
      }
      for (const upload of optionalUploads) {
        if (upload) {
          submission.set(`${upload.key}_URL`, upload.url);
        }
      }

      const result = await createCommerce(submission);
      if (!result.success) {
        throw new Error(result.error || "No se pudo radicar el comercio");
      }

      toast.success("Radicacion enviada correctamente");
      setOpen(false);
      resetState();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al enviar la radicacion");
      setLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          resetState();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-sm">
          ➕ Registrar Nuevo Comercio
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Radicación de Nuevo Comercio</DialogTitle>
          <DialogDescription>
            Diligencie el codigo del asesor, los datos del comercio y cargue los 6
            documentos obligatorios. La radicacion solo se envía cuando todos los
            archivos suben correctamente a S3.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="advisorCode">Codigo de Asesor</Label>
              <Input
                id="advisorCode"
                value={form.advisorCode}
                onChange={(event) => setForm((current) => ({ ...current, advisorCode: event.target.value }))}
                placeholder="Ej. PAOLA-001"
                readOnly={Boolean(currentAdvisorCode)}
                required
              />
              {currentAdvisorCode ? (
                <p className="text-xs text-muted-foreground">
                  Código validado para tu sesión. La radicación quedará asociada a este asesor.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Debe coincidir con un código de asesor activo registrado en el directorio comercial.
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="nit">NIT / Cedula</Label>
              <Input
                id="nit"
                value={form.nit}
                onChange={(event) => setForm((current) => ({ ...current, nit: event.target.value }))}
                placeholder="900123456-7"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="businessName">Razon Social</Label>
              <Input
                id="businessName"
                value={form.businessName}
                onChange={(event) => setForm((current) => ({ ...current, businessName: event.target.value }))}
                placeholder="Nombre del comercio"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="legalRepresentative">Nombre del Representante Legal</Label>
              <Input
                id="legalRepresentative"
                value={form.legalRepresentative}
                onChange={(event) =>
                  setForm((current) => ({ ...current, legalRepresentative: event.target.value }))
                }
                placeholder="Nombre completo del representante legal"
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="legalRepEmail">Correo Electrónico del Representante Legal</Label>
              <Input
                id="legalRepEmail"
                type="email"
                value={form.legalRepEmail}
                onChange={(event) => setForm((current) => ({ ...current, legalRepEmail: event.target.value }))}
                placeholder="usuario@dominio.com"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="businessLine">Actividad Economica</Label>
              <Input
                id="businessLine"
                value={form.businessLine}
                onChange={(event) => setForm((current) => ({ ...current, businessLine: event.target.value }))}
                placeholder="Actividad del establecimiento"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="productToSell">Producto a Vender</Label>
              <Input
                id="productToSell"
                value={form.productToSell}
                onChange={(event) => setForm((current) => ({ ...current, productToSell: event.target.value }))}
                placeholder="Televisores, motocicletas, etc."
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="redescuentoPct">Redescuento</Label>
              <Select
                value={form.redescuentoPct}
                onValueChange={(value) => setForm((current) => ({ ...current, redescuentoPct: value }))}
              >
                <SelectTrigger id="redescuentoPct" className="w-full">
                  <SelectValue placeholder="Seleccione el redescuento" />
                </SelectTrigger>
                <SelectContent>
                  {COMMERCE_REDESCUENTO_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Documentación obligatoria para radicación
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Debe completar los 6 soportes antes de habilitar el envío final.
            </p>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {ADVISOR_RADICATION_DOCUMENTS.map((document) => {
                const selectedFile = files[document.key];
                return (
                  <div key={document.key} className="grid gap-2 rounded-lg border border-border bg-background p-3">
                    <Label htmlFor={document.key}>{document.label}</Label>
                    <Input
                      id={document.key}
                      type="file"
                      accept=".pdf,image/*"
                      required
                      onChange={(event) =>
                        setFiles((current) => ({
                          ...current,
                          [document.key]: event.target.files?.[0] ?? null,
                        }))
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {selectedFile ? `Archivo listo: ${selectedFile.name}` : "Archivo pendiente por seleccionar."}
                    </p>
                  </div>
                );
              })}
            </div>

            {ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.length > 0 && (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => {
                  const selectedFile = files[document.key];
                  const optionalLabel =
                    document.key === "FOTO_FACHADA"
                      ? "Foto de la Fachada del Comercio (Opcional)"
                      : `${document.label} (Opcional)`;
                  return (
                    <div key={document.key} className="grid gap-2 rounded-lg border border-border bg-background p-3 md:col-span-2">
                      <Label htmlFor={document.key}>{optionalLabel}</Label>
                      <Input
                        id={document.key}
                        type="file"
                        accept=".pdf,image/*"
                        onChange={(event) =>
                          setFiles((current) => ({
                            ...current,
                            [document.key]: event.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        {selectedFile
                          ? `Archivo listo: ${selectedFile.name}`
                          : "Puede adjuntar este soporte si ya cuenta con la foto de la fachada."}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {!canSubmit && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Complete los campos requeridos y adjunte los 6 documentos obligatorios para habilitar
              el botón <span className="font-semibold">Enviar Radicación</span>.
            </div>
          )}

          <DialogFooter className="gap-2 sm:justify-between">
            <div className="text-sm text-muted-foreground">
              {ADVISOR_RADICATION_DOCUMENTS.length - missingDocuments.length}/{ADVISOR_RADICATION_DOCUMENTS.length} documentos listos
            </div>
            <Button type="submit" disabled={!canSubmit}>
              {loading ? "Subiendo a S3 y enviando..." : "Enviar Radicación"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
