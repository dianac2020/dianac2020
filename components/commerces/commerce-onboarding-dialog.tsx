'use client'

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
import { toast } from "sonner";
import { createCommerce } from "@/app/actions";
import { uploadFileToS3 } from "@/lib/upload-to-s3";

type Step = 1 | 2;

type CommerceDraft = {
  nit: string;
  businessName: string;
  legalRep: string;
  businessLine: string;
  redescuentoPct: string;
};

const REQUIRED_DOCUMENT_KEYS = ["RUT", "CCB", "FINANCIAL_STATES"] as const;

function normalizeNitForFolder(nit: string) {
  return nit.trim().replace(/[^\dA-Za-z-]+/g, "_");
}

export function CommerceOnboardingDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<CommerceDraft | null>(null);

  const title = useMemo(() => {
    if (step === 1) return "Registro de Comercio";
    return "Carga de Documentos";
  }, [step]);

  function handleCreate(formData: FormData) {
    setDraft({
      nit: ((formData.get("nit") as string | null) ?? "").trim(),
      businessName: ((formData.get("businessName") as string | null) ?? "").trim(),
      legalRep: ((formData.get("legalRep") as string | null) ?? "").trim(),
      businessLine: ((formData.get("businessLine") as string | null) ?? "").trim(),
      redescuentoPct: ((formData.get("redescuentoPct") as string | null) ?? "").trim(),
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
      const rut = formData.get("RUT") as File | null;
      const ccb = formData.get("CCB") as File | null;
      const financialStates = formData.get("FINANCIAL_STATES") as File | null;
      const facadePhoto = formData.get("FACADE_PHOTO") as File | null;

      if (rut?.name) files.push({ key: "RUT", file: rut });
      if (ccb?.name) files.push({ key: "CCB", file: ccb });
      if (financialStates?.name) files.push({ key: "FINANCIAL_STATES", file: financialStates });
      if (facadePhoto?.name) files.push({ key: "FACADE_PHOTO", file: facadePhoto });

      const maxBytes = 10 * 1024 * 1024;
      for (const { file } of files) {
        if (file.size > maxBytes) {
          setLoading(false);
          toast.error("Cada archivo debe pesar máximo 10MB");
          return;
        }
      }

      const missingRequiredDocs = REQUIRED_DOCUMENT_KEYS.filter((key) => !files.some((file) => file.key === key));
      if (missingRequiredDocs.length > 0) {
        setLoading(false);
        toast.error("Debe cargar RUT, Cámara de Comercio y Estados Financieros");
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
      submission.set("legalRep", draft.legalRep);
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
              : "Cargue RUT, Cámara de Comercio y Estados Financieros. Los archivos se cargan de forma segura a AWS S3."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 ? (
          <form action={handleCreate}>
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
                <Label htmlFor="legalRep" className="text-right">
                  Rep. Legal
                </Label>
                <Input id="legalRep" name="legalRep" className="col-span-3" required />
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
                <Input
                  id="redescuentoPct"
                  name="redescuentoPct"
                  className="col-span-3"
                  placeholder="0.06"
                  inputMode="decimal"
                  required
                />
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
              <div className="grid gap-2">
                <Label htmlFor="RUT">RUT</Label>
                <Input id="RUT" name="RUT" type="file" accept=".pdf,image/*" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="CCB">CCB</Label>
                <Input id="CCB" name="CCB" type="file" accept=".pdf,image/*" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="FINANCIAL_STATES">Estados Financieros</Label>
                <Input id="FINANCIAL_STATES" name="FINANCIAL_STATES" type="file" accept=".pdf,image/*" required />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="FACADE_PHOTO">Foto Fachada</Label>
                <Input id="FACADE_PHOTO" name="FACADE_PHOTO" type="file" accept="image/*" />
              </div>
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
