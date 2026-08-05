"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Download, FileText, MailCheck, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  activateCommerce,
  sendCommerceContractForSignature,
  updateCommerceRedescuento,
} from "@/app/actions";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { buildCorresponsabilidadContractText } from "@/lib/contracts/corresponsabilidad-contract";
import { buildContractPdfDoc, buildDigitalSignatureCertificateSection } from "@/lib/contracts/contract-pdf";
import { getFinancialEntityLabel } from "@/lib/financial-entities";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

type ActivationCommerce = {
  id: string;
  businessName: string;
  nit: string;
  legalRep: string;
  legalRepEmail?: string | null;
  businessLine: string;
  financialEntity: string;
  redescuentoPct: string;
  complianceReviewedAt: string | null;
  avantiNotes: string | null;
  commerceEmail: string | null;
  contractUrl: string | null;
  contractSignatureStatus: string;
  contractSignatureLinkToken: string | null;
  contractSignatureEmailSentAt: string | null;
  contractSignedAt: string | null;
  contractSignedIp: string | null;
  contractTermsAcceptedAt: string | null;
  contractSignedFileName: string | null;
};

const CONTRACT_SIGNATURE_STATUS_NOT_SENT = "NOT_SENT";
const CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT = "PENDING_CLIENT_SIGNATURE";
const CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL = "SIGNED_DIGITAL";
const DIGITAL_SIGNED_CONTRACT_FILE_NAME = "Contrato_Firmado_Digitalmente.pdf";
const DIGITAL_SIGNED_CONTRACT_MOCK_URL = "/mock-files/contrato_demo.pdf";

function shiftDecimalString(value: string, places: number) {
  const normalized = value.trim();
  if (!normalized) {
    return "";
  }

  const negative = normalized.startsWith("-");
  const unsigned = negative ? normalized.slice(1) : normalized;
  if (!/^\d+(\.\d+)?$/.test(unsigned)) {
    return "";
  }

  const [intPartRaw, fracPartRaw = ""] = unsigned.split(".");
  const digits = `${intPartRaw}${fracPartRaw}`;
  const currentDecimalIndex = intPartRaw.length;
  let nextDecimalIndex = currentDecimalIndex + places;
  let paddedDigits = digits;

  if (nextDecimalIndex < 0) {
    paddedDigits = paddedDigits.padStart(paddedDigits.length + Math.abs(nextDecimalIndex), "0");
    nextDecimalIndex = 0;
  }

  if (nextDecimalIndex > paddedDigits.length) {
    paddedDigits = paddedDigits.padEnd(nextDecimalIndex, "0");
  }

  const integerPart = paddedDigits.slice(0, nextDecimalIndex) || "0";
  const fractionPart = paddedDigits.slice(nextDecimalIndex);
  const rawResult = fractionPart ? `${integerPart}.${fractionPart}` : integerPart;
  const normalizedResult = rawResult.startsWith(".") ? `0${rawResult}` : rawResult;
  const cleaned = normalizedResult.replace(/^0+(?=\d)/, "") || "0";
  const trimmed = cleaned.includes(".") ? cleaned.replace(/\.?0+$/, "") : cleaned;
  return negative && trimmed !== "0" ? `-${trimmed}` : trimmed;
}

function formatRedescuentoPctInputValue(value: string | null | undefined) {
  if (!value?.trim()) {
    return "";
  }

  return shiftDecimalString(value, 2);
}

function buildRedescuentoPctFractionValue(value: string) {
  return shiftDecimalString(value, -2);
}

export function ContractsActivationBoard({
  commerces,
}: {
  commerces: ActivationCommerce[];
}) {
  const router = useRouter();
  const [selectedCommerceId, setSelectedCommerceId] = useState<string | null>(commerces[0]?.id ?? null);
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [redescuentoPctRaw, setRedescuentoPctRaw] = useState<string>(
    formatRedescuentoPctInputValue(commerces[0]?.redescuentoPct),
  );
  const [savingRedescuento, setSavingRedescuento] = useState(false);
  const [sendingToSignature, setSendingToSignature] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [signatureLink, setSignatureLink] = useState<string | null>(null);
  const [signedContractDownloadHref, setSignedContractDownloadHref] = useState<string | null>(null);

  const selectedCommerce = useMemo(
    () => commerces.find((commerce) => commerce.id === selectedCommerceId) ?? null,
    [commerces, selectedCommerceId],
  );

  const contractPreviewText = useMemo(() => {
    if (!selectedCommerce) {
      return "";
    }

    const redescuentoPctInput = Number.parseFloat(redescuentoPctRaw);
    const redescuentoPctFractionValue = Number.isFinite(redescuentoPctInput)
      ? buildRedescuentoPctFractionValue(redescuentoPctRaw)
      : selectedCommerce.redescuentoPct;
    const redescuentoLabel = formatRedescuentoPercent(redescuentoPctFractionValue);

    return buildCorresponsabilidadContractText({
      nombre_comercio: selectedCommerce.businessName,
      nit_comercio: selectedCommerce.nit,
      representante_legal: selectedCommerce.legalRep,
      actividad_economica: selectedCommerce.businessLine,
      entidad_financiera: getFinancialEntityLabel(selectedCommerce.financialEntity),
      tasa_redescuento: redescuentoLabel,
    });
  }, [redescuentoPctRaw, selectedCommerce]);

  const isPendingClientSignature =
    selectedCommerce?.contractSignatureStatus === CONTRACT_SIGNATURE_STATUS_PENDING_CLIENT;
  const isDigitallySigned =
    selectedCommerce?.contractSignatureStatus === CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL &&
    Boolean(selectedCommerce?.contractUrl);
  const canActivateWithManual = manualMode && Boolean(contractFile);
  const canActivateWithDigital = Boolean(isDigitallySigned && selectedCommerce?.contractUrl);
  const canActivate = !loading && (canActivateWithManual || canActivateWithDigital);

  async function handleDownloadContractPdf() {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para continuar");
      return;
    }

    const doc = await buildContractPdfDoc(contractPreviewText);

    const safeNit = selectedCommerce.nit.replace(/[^0-9A-Za-z-]/g, "").slice(0, 30) || "NIT";
    doc.save(`Contrato_Corresponsabilidad_${safeNit}.pdf`);
  }

  useEffect(() => {
    setContractFile(null);
    setManualMode(false);
    setSignatureLink(
      selectedCommerce?.contractSignatureLinkToken
        ? `/contract-sign/${selectedCommerce.contractSignatureLinkToken}`
        : null,
    );
    setRedescuentoPctRaw(formatRedescuentoPctInputValue(selectedCommerce?.redescuentoPct));
  }, [selectedCommerceId]);

  useEffect(() => {
    if (!isPendingClientSignature) {
      return;
    }

    const interval = window.setInterval(() => {
      router.refresh();
    }, 4000);

    return () => window.clearInterval(interval);
  }, [isPendingClientSignature, router]);

  useEffect(() => {
    if (!selectedCommerce || !isDigitallySigned) {
      setSignedContractDownloadHref(null);
      return;
    }

    setSignedContractDownloadHref(`/api/commerce-contracts/${selectedCommerce.id}?download=1`);
  }, [contractPreviewText, isDigitallySigned, redescuentoPctRaw, selectedCommerce]);

  async function handleSaveRedescuento() {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para continuar");
      return;
    }

    const redescuentoPctInput = Number.parseFloat(redescuentoPctRaw);
    if (!Number.isFinite(redescuentoPctInput)) {
      toast.error("Seleccione un porcentaje de redescuento válido");
      return;
    }

    setSavingRedescuento(true);
    try {
      const redescuentoPctFraction = buildRedescuentoPctFractionValue(redescuentoPctRaw);
      const result = await updateCommerceRedescuento(selectedCommerce.id, redescuentoPctFraction);
      if (!result.success) {
        throw new Error(result.error || "No se pudo actualizar el redescuento");
      }

      toast.success("Porcentaje de redescuento actualizado correctamente");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el redescuento");
    } finally {
      setSavingRedescuento(false);
    }
  }

  async function handleSendToSignature() {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para continuar");
      return;
    }

    setSendingToSignature(true);
    try {
      const result = await sendCommerceContractForSignature({ commerceId: selectedCommerce.id });
      if (!result.success) {
        throw new Error(result.error || "No se pudo enviar el contrato a firma");
      }

      setManualMode(false);
      setSignatureLink(result.signingUrl);
      toast.success(`Enlace de firma enviado a ${result.email}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo enviar el contrato a firma");
    } finally {
      setSendingToSignature(false);
    }
  }

  async function handleActivate() {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para continuar");
      return;
    }

    if (!canActivateWithDigital && !contractFile) {
      toast.error("Debe cargar el contrato de corresponsabilidad firmado en PDF");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.set("commerceId", selectedCommerce.id);
      if (canActivateWithDigital && selectedCommerce.contractUrl) {
        formData.set("contractUrl", selectedCommerce.contractUrl);
        formData.set(
          "contractFileName",
          selectedCommerce.contractSignedFileName || DIGITAL_SIGNED_CONTRACT_FILE_NAME,
        );
      } else if (contractFile) {
        const upload = await uploadFileToS3(contractFile, `commerces/${selectedCommerce.id}/contracts`);
        formData.set("contractUrl", upload.url);
        formData.set("contractFileName", contractFile.name);
      }

      const result = await activateCommerce(formData);
      if (!result.success) {
        throw new Error(result.error || "No se pudo activar el comercio");
      }

      toast.success(`Comercio activado correctamente con código ${result.commerceCode}`);
      setContractFile(null);
      setManualMode(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo activar el comercio");
    } finally {
      setLoading(false);
    }
  }

  const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
  });

  const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Comercios Listos para Contrato</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {commerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
              No hay comercios pendientes por contrato y activación.
            </div>
          ) : (
            commerces.map((commerce) => {
              const isSelected = selectedCommerceId === commerce.id;
              return (
                <button
                  key={commerce.id}
                  type="button"
                  onClick={() => setSelectedCommerceId(commerce.id)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border bg-background hover:bg-muted/40"
                  }`}
                >
                  <div className="font-semibold text-foreground">{commerce.businessName}</div>
                  <div className="mt-1 text-sm text-muted-foreground">{commerce.nit}</div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">
                      Validación aprobada
                    </Badge>
                    <Badge variant="outline" className="text-muted-foreground">
                      {formatRedescuentoPercent(commerce.redescuentoPct)}
                    </Badge>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contrato y Activación</CardTitle>
        </CardHeader>
        <CardContent>
          {!selectedCommerce ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Seleccione un comercio para cargar el contrato firmado y activarlo.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">{selectedCommerce.businessName}</p>
                  <p className="text-xs text-muted-foreground">{selectedCommerce.nit}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Representante legal
                  </p>
                  <p className="mt-1 text-sm text-foreground">{selectedCommerce.legalRep}</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedCommerce.legalRepEmail?.trim() || "Correo no registrado"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Actividad económica
                  </p>
                  <p className="mt-1 text-sm text-foreground">{selectedCommerce.businessLine}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Aprobación jurídica
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    {selectedCommerce.complianceReviewedAt
                      ? dateFormatter.format(new Date(selectedCommerce.complianceReviewedAt))
                      : "Sin fecha"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-600">
                    Aprobado por Supervisor de Contrato
                  </Badge>
                  <span className="text-sm font-medium">
                    Validación completada y comercio listo para gestión contractual.
                  </span>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-800/80">
                    Otras observaciones de la validación
                  </p>
                  <p className="mt-2 text-sm leading-6 text-emerald-950">
                    {selectedCommerce.avantiNotes?.trim()
                      ? selectedCommerce.avantiNotes
                      : "El supervisor de contrato no registró observaciones adicionales en esta validación."}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FileText className="h-4 w-4 text-primary" />
                  Contrato de corresponsabilidad
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Revise el contrato y defina si avanzará con firma digital vía OTP o con respaldo manual.
                </p>
                <div className="mt-4 grid gap-4">
                  <div className="grid gap-2">
                    <Label>Redescuento (excepcional)</Label>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="relative w-full sm:w-[220px]">
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          step="0.01"
                          value={redescuentoPctRaw}
                          onChange={(event) => setRedescuentoPctRaw(event.target.value)}
                          className="pr-10"
                          disabled={loading || savingRedescuento}
                        />
                        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                          %
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleSaveRedescuento}
                        disabled={loading || savingRedescuento || !redescuentoPctRaw}
                      >
                        {savingRedescuento ? "Guardando..." : "Guardar redescuento"}
                      </Button>
                      <Badge variant="outline" className="w-fit text-muted-foreground">
                        Actual: {formatRedescuentoPercent(selectedCommerce.redescuentoPct)}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label>Previsualización</Label>
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button type="button" variant="outline" disabled={loading}>
                            Visualizar Contrato
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-3xl">
                          <DialogHeader className="space-y-2">
                            <DialogTitle>Contrato de corresponsabilidad (Proforma)</DialogTitle>
                            <DialogDescription>
                              Esta previsualización se arma automáticamente con los datos internos del comercio.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="max-h-[65vh] overflow-y-auto rounded-xl border border-border bg-background p-5">
                            <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-foreground">
                              {contractPreviewText}
                            </pre>
                          </div>
                          <DialogFooter>
                            <Button type="button" variant="outline" onClick={handleDownloadContractPdf} disabled={loading}>
                              Descargar PDF
                            </Button>
                            <DialogClose asChild>
                              <Button type="button">Cerrar</Button>
                            </DialogClose>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      <Button
                        type="button"
                        onClick={handleSendToSignature}
                        disabled={loading || sendingToSignature || isPendingClientSignature || isDigitallySigned}
                      >
                        Enviar a Firma
                      </Button>
                      {!isPendingClientSignature && !isDigitallySigned ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setManualMode((current) => !current)}
                          disabled={loading || sendingToSignature}
                        >
                          {manualMode ? "Ocultar carga manual" : "Omitir envío digital"}
                        </Button>
                      ) : null}
                    </div>
                    {isPendingClientSignature ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                        <div className="flex flex-wrap items-center gap-2">
                          <MailCheck className="h-4 w-4" />
                          <span className="text-sm font-semibold">Pendiente de firma del cliente</span>
                          <Badge variant="outline" className="border-amber-200 bg-amber-100 text-amber-800">
                            OTP por correo
                          </Badge>
                        </div>
                        <div className="mt-2 text-sm text-amber-900/80">
                          Se envió un enlace único al correo del representante legal. La activación se habilitará cuando el
                          cliente complete la firma digital.
                        </div>
                        {selectedCommerce.contractSignatureEmailSentAt ? (
                          <div className="mt-2 text-xs text-amber-900/70">
                            Enviado el {dateTimeFormatter.format(new Date(selectedCommerce.contractSignatureEmailSentAt))}
                          </div>
                        ) : null}
                        {signatureLink ? (
                          <div className="mt-3">
                            <Button asChild type="button" variant="link" className="h-auto p-0 text-amber-900">
                              <Link href={signatureLink} target="_blank">
                                Abrir enlace de firma simulado
                              </Link>
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    {isDigitallySigned ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-600">
                            Firmado Digitalmente vía OTP
                          </Badge>
                          <span className="text-sm font-medium">Documento firmado y validado por el cliente.</span>
                        </div>
                        <a
                          href={signedContractDownloadHref || "#"}
                          download={selectedCommerce.contractSignedFileName || DIGITAL_SIGNED_CONTRACT_FILE_NAME}
                          className="mt-4 flex cursor-pointer items-center gap-3 rounded-lg border border-emerald-200 bg-white/70 p-3 transition-all hover:border-emerald-300 hover:bg-white hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2"
                          aria-label="Descargar contrato firmado digitalmente"
                          title="Descargar contrato firmado digitalmente"
                          onClick={(event) => {
                            if (!signedContractDownloadHref) {
                              event.preventDefault();
                              toast.error("El archivo firmado todavía no está disponible para descarga");
                            }
                          }}
                        >
                          <FileText className="h-5 w-5 text-emerald-700" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-emerald-900 underline decoration-emerald-300 underline-offset-4">
                              {selectedCommerce.contractSignedFileName || DIGITAL_SIGNED_CONTRACT_FILE_NAME}
                            </p>
                            <p className="text-xs text-emerald-900/70">
                              {selectedCommerce.contractSignedAt
                                ? `Firmado el ${dateTimeFormatter.format(new Date(selectedCommerce.contractSignedAt))}`
                                : "Firma registrada"}
                            </p>
                            <p className="text-xs text-emerald-900/70">
                              {selectedCommerce.contractSignedIp
                                ? `IP ${selectedCommerce.contractSignedIp}`
                                : "IP no disponible"}
                            </p>
                          </div>
                          <Download className="h-4 w-4 shrink-0 text-emerald-700" />
                        </a>
                      </div>
                    ) : null}
                  </div>

                  {manualMode ? (
                    <div className="grid gap-2">
                      <Label htmlFor="contractPdf">Contrato firmado (PDF)</Label>
                      <Input
                        id="contractPdf"
                        type="file"
                        accept="application/pdf"
                        disabled={loading || isPendingClientSignature}
                        onChange={(event) => setContractFile(event.target.files?.[0] ?? null)}
                      />
                      <p className="text-xs text-muted-foreground">
                        Use esta opción solo cuando el comercio haya firmado en físico y se requiera respaldo manual.
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <ShieldCheck className="h-4 w-4" />
                  Acción final
                </div>
                <p className="text-sm">
                  Al activar el comercio se actualizará a estado <span className="font-semibold">Activo</span>, etapa{" "}
                  <span className="font-semibold">Completado</span> y se generará automáticamente un código como{" "}
                  <span className="font-semibold">COM-001</span>.
                </p>
                <div>
                  <Button
                    type="button"
                    onClick={handleActivate}
                    disabled={!canActivate}
                    className={canActivate ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}
                  >
                    {loading ? "Activando comercio..." : "Activar Comercio"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
