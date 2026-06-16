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
import { createCommerce, uploadCommerceDocs } from "@/app/actions";
import { upload } from "@vercel/blob/client";

type Step = 1 | 2;

export function CommerceOnboardingDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [commerceId, setCommerceId] = useState<string | null>(null);

  const title = useMemo(() => {
    if (step === 1) return "Registro de Comercio";
    return "Carga de Documentos";
  }, [step]);

  async function handleCreate(formData: FormData) {
    setLoading(true);
    const result = await createCommerce(formData);
    setLoading(false);

    if (result.success && result.commerceId) {
      setCommerceId(result.commerceId);
      setStep(2);
      toast.success("Comercio creado. Continúe con la carga de documentos.");
      return;
    }

    toast.error(result.error || "Error al crear comercio");
  }

  async function handleDocs(formData: FormData) {
    if (!commerceId) {
      toast.error("No se encontró el comercio");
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

      const uploads = await Promise.all(
        files.map(async ({ key, file }) => {
          const safeName = file.name.replace(/[^\w.\-]+/g, "_");
          const blob = await upload(`commerces/${commerceId}/${key}/${safeName}`, file, {
            access: "public",
            handleUploadUrl: "/api/blob/upload",
          });
          return { key, url: blob.url };
        }),
      );

      for (const { key } of files) formData.delete(key);
      for (const { key, url } of uploads) formData.set(`${key}_URL`, url);

      const result = await uploadCommerceDocs(commerceId, formData);
      setLoading(false);

      if (result.success) {
        toast.success("Documentos cargados");
        setOpen(false);
        setStep(1);
        setCommerceId(null);
        return;
      }

      toast.error(result.error || "Error al cargar documentos");
    } catch {
      setLoading(false);
      toast.error("Error al cargar documentos");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) {
          setStep(1);
          setCommerceId(null);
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
              : "Cargue documentos de soporte. Para el demo, se guardan como referencias mock."}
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
                <Input id="RUT" name="RUT" type="file" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="CCB">CCB</Label>
                <Input id="CCB" name="CCB" type="file" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="FINANCIAL_STATES">Estados Financieros</Label>
                <Input id="FINANCIAL_STATES" name="FINANCIAL_STATES" type="file" />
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
