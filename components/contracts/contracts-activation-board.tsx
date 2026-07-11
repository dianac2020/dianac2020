"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { activateCommerce } from "@/app/actions";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { uploadFileToS3 } from "@/lib/upload-to-s3";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ActivationCommerce = {
  id: string;
  businessName: string;
  nit: string;
  legalRep: string;
  businessLine: string;
  redescuentoPct: number;
  complianceReviewedAt: string | null;
  avantiNotes: string | null;
};

export function ContractsActivationBoard({
  commerces,
}: {
  commerces: ActivationCommerce[];
}) {
  const router = useRouter();
  const [selectedCommerceId, setSelectedCommerceId] = useState<string | null>(commerces[0]?.id ?? null);
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedCommerce = useMemo(
    () => commerces.find((commerce) => commerce.id === selectedCommerceId) ?? null,
    [commerces, selectedCommerceId],
  );

  useEffect(() => {
    setContractFile(null);
  }, [selectedCommerceId]);

  async function handleActivate() {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para continuar");
      return;
    }

    if (!contractFile) {
      toast.error("Debe cargar el contrato de corresponsabilidad firmado en PDF");
      return;
    }

    setLoading(true);
    try {
      const upload = await uploadFileToS3(contractFile, `commerces/${selectedCommerce.id}/contracts`);

      const formData = new FormData();
      formData.set("commerceId", selectedCommerce.id);
      formData.set("contractUrl", upload.url);

      const result = await activateCommerce(formData);
      if (!result.success) {
        throw new Error(result.error || "No se pudo activar el comercio");
      }

      toast.success(`Comercio activado correctamente con código ${result.commerceCode}`);
      setContractFile(null);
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
                      Visita Alcanos aprobada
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
                    Aprobado por Alcanos
                  </Badge>
                  <span className="text-sm font-medium">
                    Validación en campo completada y lista para gestión contractual.
                  </span>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-800/80">
                    Observaciones de la visita
                  </p>
                  <p className="mt-2 text-sm leading-6 text-emerald-950">
                    {selectedCommerce.avantiNotes?.trim()
                      ? selectedCommerce.avantiNotes
                      : "Alcanos no registró observaciones adicionales en esta visita."}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <FileText className="h-4 w-4 text-primary" />
                  Contrato de corresponsabilidad firmado
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Cargue el PDF firmado para completar la activación y generar el código único del comercio.
                </p>
                <div className="mt-4 grid gap-2">
                  <Label htmlFor="contractPdf">Archivo PDF</Label>
                  <Input
                    id="contractPdf"
                    type="file"
                    accept="application/pdf"
                    disabled={loading}
                    onChange={(event) => setContractFile(event.target.files?.[0] ?? null)}
                  />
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
                  <Button type="button" onClick={handleActivate} disabled={loading || !contractFile}>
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

