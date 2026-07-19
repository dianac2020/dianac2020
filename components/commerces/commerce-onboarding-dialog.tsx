'use client'

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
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
import { toast } from "sonner";
import { createCommerce } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import {
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  ADVISOR_RADICATION_DOCUMENTS,
  COMMERCE_REDESCUENTO_OPTIONS,
} from "@/lib/commerce-flow";

type Step = 1 | 2;

type CommerceDraft = {
  nit: string;
  businessName: string;
  legalRepresentative: string;
  legalRepEmail: string;
  businessLine: string;
  redescuentoPct: string;
};

function normalizeNitForFolder(nit: string) {
  return nit.trim().replace(/[^\dA-Za-z-]+/g, "_");
}

export function CommerceOnboardingDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<CommerceDraft | null>(null);
  const [redescuentoPct, setRedescuentoPct] = useState(COMMERCE_REDESCUENTO_OPTIONS[0]?.value ?? "0.01");

  const title = useMemo(() => {
    if (step === 1) return "Registro de Comercio";
    return "Carga de Documentos";
  }, [step]);

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setDraft({
      nit: ((formData.get("nit") as string | null) ?? "").trim(),
      businessName: ((formData.get("businessName") as string | null) ?? "").trim(),
      legalRepresentative: ((formData.get("legalRepresentative") as string | null) ?? "").trim(),
      legalRepEmail: ((formData.get("legalRepEmail") as string | null) ?? "").trim(),
      businessLine: ((formData.get("businessLine") as string | null) ?? "").trim(),
      redescuentoPct,
    });
    setStep(2);
  }

  async function handleDocs(formData: FormData) {
    if (!draft) {
      toast.error("Complete primero los datos del comercio");
      return;
    }

    setLoading(true);
    try {
      const files: Array<{ key: string; file: File }> = [];
      for (const document of ADVISOR_RADICATION_DOCUMENTS) {
        const file = formData.get(document.key) as File | null;
        if (file?.name) {
          files.push({ key: document.key, file });
        }
      }

      for (const document of ADVISOR_OPTIONAL_RADICATION_DOCUMENTS) {
        const file = formData.get(document.key) as File | null;
        if (file?.name) {
          files.push({ key: document.key, file });
        }
      }

      const maxBytes = 10 * 1024 * 1024;
      for (const { file } of files) {
        if (file.size > maxBytes) {
          setLoading(false);
          toast.error("Cada archivo debe pesar máximo 10MB");
          return;
        }
      }

      const missingRequiredDocs = ADVISOR_RADICATION_DOCUMENTS.filter(
        (document) => !files.some((file) => file.key === document.key),
      );
      if (missingRequiredDocs.length > 0) {
        setLoading(false);
        toast.error("Debe cargar los 6 documentos obligatorios del expediente jurídico");
        return;
      }

      const folderPrefix = `commerces/${normalizeNitForFolder(draft.nit)}`;

      const uploads = await Promise.all(
        files.map(async ({ key, file }) => {
          const upload = await uploadFileToS3(file, `${folderPrefix}/${key}`);
          return { key, url: upload.url };
        }),
      );

      const submission = new FormData();
      submission.set("nit", draft.nit);
      submission.set("businessName", draft.businessName);
      submission.set("legalRepresentative", draft.legalRepresentative);
      submission.set("legalRep", draft.legalRepresentative);
      submission.set("legalRepEmail", draft.legalRepEmail);
      submission.set("businessLine", draft.businessLine);
      submission.set("redescuentoPct", draft.redescuentoPct);
      for (const { key, url } of uploads) {
        submission.set(`${key}_URL`, url);
      }

      const result = await createCommerce(submission);
      setLoading(false);

      if (result.success) {
        toast.success(`Comercio creado con ${result.docsCount ?? uploads.length} documentos cargados`);
        setOpen(false);
        setStep(1);
        setDraft(null);
        setRedescuentoPct(COMMERCE_REDESCUENTO_OPTIONS[0]?.value ?? "0.01");
        return;
      }

      toast.error(result.error || "Error al cargar documentos");
    } catch (error) {
      setLoading(false);
      toast.error(error instanceof Error ? error.message : "Error al cargar documentos");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) {
          setStep(1);
          setDraft(null);
          setLoading(false);
          setRedescuentoPct(COMMERCE_REDESCUENTO_OPTIONS[0]?.value ?? "0.01");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>Nuevo Comercio</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Complete la información básica del comercio."
              : "Cargue el expediente jurídico obligatorio del comercio. Los archivos se cargan de forma segura a AWS S3."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <form onSubmit={handleCreate}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="nit" className="text-right">
                  NIT
                </Label>
                <Input id="nit" name="nit" className="col-span-3" placeholder="900123456-7" required />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="businessName" className="text-right">
                  Nombre
                </Label>
                <Input id="businessName" name="businessName" className="col-span-3" required />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="legalRepresentative" className="text-right">
                  Nombre del Representante Legal
                </Label>
                <Input id="legalRepresentative" name="legalRepresentative" className="col-span-3" required />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="legalRepEmail" className="text-right">
                  Correo Rep. Legal
                </Label>
                <Input
                  id="legalRepEmail"
                  name="legalRepEmail"
                  type="email"
                  className="col-span-3"
                  placeholder="usuario@dominio.com"
                  required
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="businessLine" className="text-right">
                  Actividad
                </Label>
                <Input id="businessLine" name="businessLine" className="col-span-3" required />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="redescuentoPct" className="text-right">
                  Redesc.
                </Label>
                <div className="col-span-3">
                  <Select value={redescuentoPct} onValueChange={setRedescuentoPct}>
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
            </div>
            <DialogFooter>
              <Button type="submit" disabled={loading}>
                {loading ? "Guardando..." : "Continuar"}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form action={handleDocs}>
            <div className="grid gap-4 py-4">
              {ADVISOR_RADICATION_DOCUMENTS.map((document) => (
                <div key={document.key} className="grid gap-2">
                  <Label htmlFor={document.key}>{document.label}</Label>
                  <Input id={document.key} name={document.key} type="file" accept=".pdf,image/*" required />
                </div>
              ))}
              {ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => (
                <div key={document.key} className="grid gap-2">
                  <Label htmlFor={document.key}>{document.label} (Opcional)</Label>
                  <Input
                    id={document.key}
                    name={document.key}
                    type="file"
                    accept={document.key === "FOTO_FACHADA" ? "image/*" : ".pdf,image/*"}
                  />
                </div>
              ))}
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setStep(1)}
                disabled={loading}
              >
                Atrás
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Cargando..." : "Finalizar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
