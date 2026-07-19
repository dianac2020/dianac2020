"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  confirmCommerceContractOtpSignature,
  requestCommerceContractOtp,
} from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type PublicContractSigningProps = {
  linkToken: string;
  businessName: string;
  nit: string;
  legalRep: string;
  legalRepEmail: string | null;
  redescuentoLabel: string;
  signatureStatus: string;
  signedAt: string | null;
  signedIp: string | null;
  termsAcceptedAt: string | null;
};

const CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL = "SIGNED_DIGITAL";

export function PublicContractSigning({
  linkToken,
  businessName,
  nit,
  legalRep,
  legalRepEmail,
  redescuentoLabel,
  signatureStatus,
  signedAt,
  signedIp,
  termsAcceptedAt,
}: PublicContractSigningProps) {
  const router = useRouter();
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpMeta, setOtpMeta] = useState<{ expiresAt: string; code: string | null } | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const dateTimeFormatter = new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function handleRequestOtp() {
    setRequestingOtp(true);
    try {
      const result = await requestCommerceContractOtp(linkToken);
      if (!result.success) {
        throw new Error(result.error || "No se pudo generar el OTP");
      }

      setOtpMeta({
        expiresAt: result.expiresAt,
        code: result.code,
      });

      toast.success(
        result.email
          ? `Se envió un código de 6 dígitos a ${result.email}`
          : "Se generó el código OTP para la firma digital",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo generar el OTP");
    } finally {
      setRequestingOtp(false);
    }
  }

  async function handleVerifyOtp() {
    setVerifyingOtp(true);
    try {
      const result = await confirmCommerceContractOtpSignature({
        linkToken,
        code: otpCode,
        acceptTerms,
      });
      if (!result.success) {
        throw new Error(result.error || "No se pudo validar la firma");
      }

      toast.success("Contrato firmado digitalmente");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo validar la firma");
    } finally {
      setVerifyingOtp(false);
    }
  }

  const isSigned = signatureStatus === CONTRACT_SIGNATURE_STATUS_SIGNED_DIGITAL;

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Firma Digital del Contrato</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Razón social</p>
              <p className="mt-1 text-sm font-semibold text-foreground">{businessName}</p>
              <p className="text-xs text-muted-foreground">{nit}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Representante legal</p>
              <p className="mt-1 text-sm text-foreground">{legalRep}</p>
              <p className="text-xs text-muted-foreground">{legalRepEmail || "Correo no registrado"}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Redescuento</p>
              <p className="mt-1 text-sm text-foreground">{redescuentoLabel}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Contrato de corresponsabilidad (Proforma)
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
              <p>
                El comercio <span className="font-semibold text-foreground">{businessName}</span>, identificado con NIT{" "}
                <span className="font-semibold text-foreground">{nit}</span>, acepta los términos de corresponsabilidad
                comercial y operación financiera bajo el redescuento pactado de{" "}
                <span className="font-semibold text-foreground">{redescuentoLabel}</span>.
              </p>
              <p>
                El representante legal <span className="font-semibold text-foreground">{legalRep}</span> declara conocer
                las condiciones del servicio, autoriza el tratamiento de datos y acepta la formalización digital del
                contrato mediante validación OTP enviada a su correo.
              </p>
            </div>
          </div>

          {isSigned ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-600">
                  Firmado Digitalmente
                </Badge>
                <span className="text-sm font-medium">La firma fue validada vía OTP y quedó registrada.</span>
              </div>
              <div className="mt-4 grid gap-2 text-sm text-emerald-900/80">
                <div>
                  Fecha de firma:{" "}
                  <span className="font-medium">
                    {signedAt ? dateTimeFormatter.format(new Date(signedAt)) : "No disponible"}
                  </span>
                </div>
                <div>
                  IP registrada: <span className="font-medium">{signedIp || "No disponible"}</span>
                </div>
                <div>
                  Aceptación de términos:{" "}
                  <span className="font-medium">
                    {termsAcceptedAt ? dateTimeFormatter.format(new Date(termsAcceptedAt)) : "No disponible"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-background p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Firma por código OTP
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Presione el botón para generar el código OTP que se enviará al correo del representante legal.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button type="button" onClick={handleRequestOtp} disabled={requestingOtp}>
                  {requestingOtp ? "Generando código..." : "Firmar Contrato"}
                </Button>
              </div>

              {otpMeta ? (
                <div className="mt-5 grid gap-4 rounded-xl border border-border bg-muted/20 p-4">
                  <div className="text-sm text-muted-foreground">
                    Código enviado. Expira el{" "}
                    <span className="font-medium text-foreground">
                      {dateTimeFormatter.format(new Date(otpMeta.expiresAt))}
                    </span>
                  </div>
                  {otpMeta.code ? (
                    <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                      Código OTP simulado: <span className="font-mono font-semibold">{otpMeta.code}</span>
                    </div>
                  ) : null}
                  <div className="grid gap-2">
                    <Label htmlFor="otpCode">Código OTP</Label>
                    <Input
                      id="otpCode"
                      value={otpCode}
                      onChange={(event) => setOtpCode(event.target.value)}
                      inputMode="numeric"
                      placeholder="Ingrese el código de 6 dígitos"
                      maxLength={6}
                    />
                  </div>
                  <label className="flex items-start gap-3 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(event) => setAcceptTerms(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border"
                    />
                    <span>Acepto los términos y autorizo la firma digital del contrato de corresponsabilidad.</span>
                  </label>
                  <div>
                    <Button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={verifyingOtp || otpCode.trim().length !== 6 || !acceptTerms}
                    >
                      {verifyingOtp ? "Validando firma..." : "Confirmar Firma"}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
