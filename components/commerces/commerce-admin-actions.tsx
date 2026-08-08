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
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  formatRedescuentoPercent,
  getCommerceRequiredDocuments,
} from "@/lib/commerce-flow";

type CommerceAttachmentItem = {
  id: string;
  type: string;
  url: string;
};

function normalizePercentDisplayString(value: string): string {
  if (!value.trim()) return value;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return Number(numeric.toFixed(2)).toString();
}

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
  const [editOpen, setEditOpen] = useState(false);

  const initialPercentDisplay = normalizePercentDisplayString(
    Number(((initialRedescuentoPct ?? 0) * 100).toFixed(2)).toString(),
  );
  const [inputRedescuentoPercent, setInputRedescuentoPercent] = useState<string>(initialPercentDisplay);
  const initialStoredFraction = initialRedescuentoPct ?? 0;
  const displayInitialStoredPercent = formatRedescuentoPercent(initialStoredFraction);

  const currentPreviewFraction = useMemo(() => {
    const parsed = Number(inputRedescuentoPercent);
    if (!Number.isFinite(parsed)) return 0;
    return parsed / 100;
  }, [inputRedescuentoPercent]);
  const currentPreviewPercentLabel = formatRedescuentoPercent(currentPreviewFraction);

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
      const trimmedValue = (inputRedescuentoPercent ?? "").toString().trim();
      const parsedDisplay = Number(trimmedValue);

      if (!trimmedValue || Number.isNaN(parsedDisplay)) {
        toast.error("Por favor ingrese un valor numérico para el redescuento");
        return;
      }

      if (parsedDisplay < 1 || parsedDisplay > 10) {
        toast.error("El redescuento debe estar entre 1% y 10%");
        return;
      }

      const normalizedDisplay = Number(parsedDisplay.toFixed(2));
      const storedFraction = normalizedDisplay / 100;
      const storedString = storedFraction.toString();

      const result = await updateCommerceRedescuento(commerceId, storedString);
      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar el redescuento");
        return;
      }

      toast.success("Redescuento actualizado correctamente");
      setInputRedescuentoPercent(normalizedDisplay.toString());
      router.refresh();
      setEditOpen(false);
    });
  }

  return (
    <div className="flex items-center gap-4 text-slate-400">
      <Dialog open={editOpen} onOpenChange={(next) => setEditOpen(next)}>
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
              <div className="relative">
                <Input
                  id={`commerce-redescuento-${commerceId}`}
                  type="number"
                  min={1}
                  max={10}
                  step="any"
                  value={inputRedescuentoPercent}
                  onChange={(event) => setInputRedescuentoPercent(normalizePercentDisplayString(event.target.value))}
                  className="pr-10"
                  placeholder="Ej. 3.8"
                />
                <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                  %
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Valor permitido entre 1% y 10%. Usa decimales si lo necesitas (ej. 3.5, 2.7, 6.95).
              </p>
            </div>
            <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Valor guardado actualmente
                  </p>
                  <p className="mt-1 text-sm font-semibold text-foreground">
                    {displayInitialStoredPercent}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Vista previa (cambios sin guardar)
                  </p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      currentPreviewPercentLabel === displayInitialStoredPercent
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }`}
                  >
                    {currentPreviewPercentLabel}
                  </p>
                </div>
              </div>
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
