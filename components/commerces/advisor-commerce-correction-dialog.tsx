'use client'

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, FileUp, RefreshCcw } from "lucide-react";
import { toast } from "sonner";
import { uploadCommerceDocs } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import {
  ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  ADVISOR_RADICATION_DOCUMENTS,
  buildAdvisorCommerceUploadFolder,
  getCommerceDocumentUrl,
} from "@/lib/commerce-flow";
import { BANK_CERTIFICATION_ATTACHMENT_TYPE } from "@/lib/commerce-banking";
import { uploadFileToS3 } from "@/lib/upload-to-s3";

type CommerceAttachmentItem = {
  type: string;
  url: string;
  accessUrl?: string;
};

type ReplacementFiles = Record<string, File | null>;

const BANK_CERTIFICATION_DOCUMENT = {
  key: BANK_CERTIFICATION_ATTACHMENT_TYPE,
  label: "Certificación bancaria",
} as const;

const ALL_DOCUMENTS = [
  ...ADVISOR_RADICATION_DOCUMENTS,
  ...ADVISOR_OPTIONAL_RADICATION_DOCUMENTS,
  BANK_CERTIFICATION_DOCUMENT,
] as const;

export function AdvisorCommerceCorrectionDialog({
  commerceId,
  nit,
  businessName,
  rejectionReason,
  attachments,
  currentUserId,
  currentAdvisorCode,
}: {
  commerceId: string;
  nit: string;
  businessName: string;
  rejectionReason?: string | null;
  attachments: CommerceAttachmentItem[];
  currentUserId: string;
  currentAdvisorCode?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [replacementFiles, setReplacementFiles] = useState<ReplacementFiles>({});
  const [advisorCorrectionNote, setAdvisorCorrectionNote] = useState("");

  function getCurrentDocumentUrl(documentKey: (typeof ALL_DOCUMENTS)[number]["key"]) {
    return getCommerceDocumentUrl(attachments, documentKey);
  }

  function getCurrentDocumentAccessUrl(documentKey: (typeof ALL_DOCUMENTS)[number]["key"]) {
    return attachments.find((attachment) => attachment.type === documentKey)?.accessUrl ?? getCurrentDocumentUrl(documentKey);
  }

  const currentDocuments = useMemo(
    () =>
      ALL_DOCUMENTS.map((document) => ({
        ...document,
        url: getCurrentDocumentUrl(document.key),
        accessUrl: getCurrentDocumentAccessUrl(document.key),
        replacement: replacementFiles[document.key] ?? null,
      })),
    [attachments, replacementFiles],
  );

  const selectedReplacementCount = useMemo(
    () => currentDocuments.filter((document) => document.replacement).length,
    [currentDocuments],
  );

  const missingMandatoryDocuments = useMemo(
    () =>
      [...ADVISOR_RADICATION_DOCUMENTS, BANK_CERTIFICATION_DOCUMENT].filter((document) => {
        const currentUrl = getCommerceDocumentUrl(attachments, document.key);
        const replacementFile = replacementFiles[document.key];
        return !currentUrl && !replacementFile;
      }),
    [attachments, replacementFiles],
  );

  const normalizedObservation = rejectionReason?.trim() ?? "";
  const normalizedAdvisorCorrectionNote = advisorCorrectionNote.trim();

  function resetState() {
    setReplacementFiles({});
    setAdvisorCorrectionNote("");
    setLoading(false);
  }

  async function handleSubmit() {
    if (selectedReplacementCount === 0) {
      toast.error("Seleccione al menos un soporte para reemplazar antes de reenviar el expediente");
      return;
    }

    if (normalizedAdvisorCorrectionNote.length < 10) {
      toast.error("Debe registrar una observación clara de la corrección antes de reenviar el expediente");
      return;
    }

    if (missingMandatoryDocuments.length > 0) {
      toast.error("Aún faltan documentos obligatorios del expediente para volver a radicar");
      return;
    }

    setLoading(true);
    try {
      const uploadFolder = currentAdvisorCode?.trim()
        ? buildAdvisorCommerceUploadFolder(currentUserId, currentAdvisorCode.trim(), nit)
        : `commerces/advisors/${currentUserId}/${nit.trim().replace(/[^\dA-Za-z-]+/g, "_")}`;

      const uploadedReplacements = await Promise.all(
        currentDocuments.map(async (document) => {
          const file = document.replacement;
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

      const replacementUrlMap = new Map(
        uploadedReplacements
          .filter(
            (
              item,
            ): item is NonNullable<(typeof uploadedReplacements)[number]> => item !== null,
          )
          .map((item) => [item.key, item.url]),
      );

      const submission = new FormData();
      for (const document of currentDocuments) {
        const resolvedUrl = replacementUrlMap.get(document.key) ?? document.url ?? "";
        if (resolvedUrl) {
          submission.set(`${document.key}_URL`, resolvedUrl);
        }
      }
      submission.set("advisorCorrectionNote", normalizedAdvisorCorrectionNote);

      const result = await uploadCommerceDocs(commerceId, submission);
      if (!result.success) {
        throw new Error(result.error || "No se pudo reenviar el expediente a validación jurídica");
      }

      toast.success("Expediente reenviado a Validación Jurídica correctamente");
      setOpen(false);
      resetState();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo reenviar el expediente");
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
        <Button
          type="button"
          size="sm"
          className="w-full gap-2 bg-sky-600 text-white hover:bg-sky-700 sm:w-auto"
        >
          <RefreshCcw className="h-4 w-4" />
          Corregir expediente
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Corrección Jurídica del Expediente</DialogTitle>
          <DialogDescription>
            Reemplace los soportes observados por cumplimiento y reenvíe el expediente a la bandeja de
            validación jurídica.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-border bg-muted/20 p-4">
          <p className="text-sm font-semibold text-foreground">{businessName}</p>
          <p className="mt-1 text-xs text-muted-foreground">NIT {nit}</p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertCircle className="h-4 w-4" />
            Observación de cumplimiento
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-amber-900/90">
            {normalizedObservation || "No se encontró una observación detallada para este expediente."}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Documentos del expediente</h3>
              <p className="text-xs text-muted-foreground">
                Puede mantener soportes vigentes y reemplazar únicamente los documentos observados.
              </p>
            </div>
            <Badge variant="outline">{selectedReplacementCount} archivo(s) seleccionado(s)</Badge>
          </div>

          <div className="mt-4 grid gap-4">
            {currentDocuments.map((document) => (
              <div key={document.key} className="rounded-lg border border-border p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-foreground">{document.label}</p>
                      {"optional" in document && document.optional ? (
                        <Badge variant="outline">Opcional</Badge>
                      ) : null}
                      {document.url ? (
                        <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                          Cargado
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                          Faltante
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {document.replacement
                        ? `Nuevo archivo listo: ${document.replacement.name}`
                        : document.url
                          ? "Puede conservar este soporte o reemplazarlo por una versión corregida."
                          : "Este soporte no está disponible y debe cargarse para volver a radicar."}
                    </p>
                  </div>

                  {document.accessUrl ? (
                    <a
                      href={document.accessUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      <Eye className="h-4 w-4" />
                      Abrir actual
                    </a>
                  ) : null}
                </div>

                <div className="mt-4 grid gap-2">
                  <Label htmlFor={`${commerceId}-${document.key}`}>Reemplazar soporte</Label>
                  <Input
                    id={`${commerceId}-${document.key}`}
                    type="file"
                    accept={document.key === "FOTO_FACHADA" ? "image/*" : ".pdf,image/*"}
                    disabled={loading}
                    onChange={(event) =>
                      setReplacementFiles((current) => ({
                        ...current,
                        [document.key]: event.target.files?.[0] ?? null,
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background p-4">
          <div className="grid gap-2">
            <Label htmlFor={`advisor-correction-note-${commerceId}`}>Observaciones de la corrección</Label>
            <Textarea
              id={`advisor-correction-note-${commerceId}`}
              value={advisorCorrectionNote}
              onChange={(event) => setAdvisorCorrectionNote(event.target.value)}
              placeholder="Ej. ya se subsanó la Cámara de Comercio y se adjuntó la versión vigente."
              className="min-h-28"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">
              Este campo es obligatorio y debe explicar qué documento o requisito ya fue subsanado.
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="text-xs text-muted-foreground">
            Al reenviar, el expediente volverá a la bandeja de Aprobaciones del Oficial de Cumplimiento.
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={loading || selectedReplacementCount === 0 || normalizedAdvisorCorrectionNote.length < 10}
            >
              <FileUp className="h-4 w-4" />
              {loading ? "Reenviando..." : "Reenviar a Validación Jurídica"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
