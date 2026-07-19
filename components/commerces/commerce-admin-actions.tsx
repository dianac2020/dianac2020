'use client'

import { useMemo, useState, useTransition } from "react";
import { Eye, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateCommerceRedescuento } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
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
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  COMMERCE_REDESCUENTO_OPTIONS,
  formatRedescuentoPercent,
  getCommerceRequiredDocuments,
} from "@/lib/commerce-flow";

type CommerceAttachmentItem = {
  id: string;
  type: string;
  url: string;
};

export function CommerceAdminActions({
  commerceId,
  nit,
  businessName,
  legalRep,
  legalRepEmail,
  businessLine,
  initialRedescuentoPct,
  attachments,
}: {
  commerceId: string;
  nit: string;
  businessName: string;
  legalRep: string;
  legalRepEmail?: string | null;
  businessLine: string;
  initialRedescuentoPct: number;
  attachments: CommerceAttachmentItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [redescuentoPct, setRedescuentoPct] = useState(initialRedescuentoPct.toString());

  const requiredDocuments = useMemo(() => {
    const attachmentMap = new Map(attachments.map((attachment) => [attachment.type, attachment]));
    return getCommerceRequiredDocuments().map((document) => ({
      key: document.key,
      label: document.label,
      attachment:
        attachmentMap.get(document.key) ??
        attachments.find((attachment) => {
          if (document.key === "CAMARA_COMERCIO") return attachment.type === "CCB";
          if (document.key === "ESTADOS_FINANCIEROS") return attachment.type === "FINANCIAL_STATES";
          return false;
        }) ??
        null,
    }));
  }, [attachments]);

  const optionalDocuments = useMemo(
    () =>
      ADVISOR_OPTIONAL_RADICATION_DOCUMENTS.map((document) => ({
        key: document.key,
        label: document.label,
        attachment: attachments.find((attachment) =>
          document.key === "FOTO_FACHADA"
            ? attachment.type === "FOTO_FACHADA" || attachment.type === "FACADE_PHOTO"
            : attachment.type === document.key,
        ) ?? null,
      })),
    [attachments],
  );

  function handleSaveRedescuento() {
    startTransition(async () => {
      const result = await updateCommerceRedescuento(commerceId, redescuentoPct);
      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar el redescuento");
        return;
      }

      toast.success("Redescuento actualizado correctamente");
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4 text-slate-400">
      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            title="Editar porcentaje de redescuento"
            aria-label={`Editar porcentaje de redescuento de ${businessName}`}
            className="rounded-md p-1 transition-colors hover:text-sky-600"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Configuración del Comercio</DialogTitle>
            <DialogDescription>
              Consulte el NIT del expediente y ajuste el porcentaje de redescuento operativo.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor={`commerce-nit-${commerceId}`}>NIT</Label>
              <Input id={`commerce-nit-${commerceId}`} value={nit} readOnly />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`commerce-redescuento-${commerceId}`}>Porcentaje de redescuento</Label>
              <Select value={redescuentoPct} onValueChange={setRedescuentoPct}>
                <SelectTrigger id={`commerce-redescuento-${commerceId}`} className="w-full">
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
            <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
              Valor actual configurado:{" "}
              <span className="font-semibold text-foreground">
                {formatRedescuentoPercent(Number(redescuentoPct))}
              </span>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="button" onClick={handleSaveRedescuento} disabled={isPending}>
              {isPending ? "Guardando..." : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            title="Ver expediente de comercio"
            aria-label={`Ver expediente de ${businessName}`}
            className="rounded-md p-1 transition-colors hover:text-emerald-600"
          >
            <Eye className="h-4 w-4" />
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Expediente del Comercio</DialogTitle>
            <DialogDescription>
              Revise los documentos cargados en AWS S3 y la información base del expediente comercial.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{businessName}</p>
              <p className="text-xs text-muted-foreground">{nit}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Representante legal</p>
              <p className="mt-1 text-sm text-foreground">{legalRep || "Pendiente por validar"}</p>
              <p className="text-xs text-muted-foreground">{legalRepEmail?.trim() || "Correo no registrado"}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Actividad económica</p>
              <p className="mt-1 text-sm text-foreground">{businessLine || "No registrada"}</p>
            </div>
          </div>

          <div className="grid gap-4">
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Documentos obligatorios</h3>
                  <p className="text-xs text-muted-foreground">Acceso seguro al expediente radicado del comercio.</p>
                </div>
                <span className="rounded-full border border-border bg-muted/30 px-3 py-1 text-xs font-medium text-muted-foreground">
                  {requiredDocuments.filter((document) => document.attachment).length}/{requiredDocuments.length} listos
                </span>
              </div>

              <div className="mt-4 grid gap-3">
                {requiredDocuments.map((document) => (
                  <div
                    key={document.key}
                    className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">{document.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {document.attachment
                          ? "Documento cargado y listo para consulta."
                          : "Documento no disponible en este expediente."}
                      </p>
                    </div>
                    {document.attachment ? (
                      <a
                        href={`/api/commerce-attachments/${document.attachment.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        Abrir documento
                      </a>
                    ) : (
                      <span className="inline-flex h-8 items-center rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-medium text-rose-700">
                        Faltante
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {optionalDocuments.some((document) => document.attachment) && (
              <div className="rounded-xl border border-border bg-background p-4">
                <h3 className="text-sm font-semibold text-foreground">Soportes complementarios</h3>
                <div className="mt-4 grid gap-3">
                  {optionalDocuments
                    .filter((document) => document.attachment)
                    .map((document) => (
                      <div
                        key={document.key}
                        className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">{document.label}</p>
                          <p className="text-xs text-muted-foreground">Soporte adicional disponible para revisión.</p>
                        </div>
                        <a
                          href={`/api/commerce-attachments/${document.attachment!.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                        >
                          Abrir documento
                        </a>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
