"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MapPinned, XCircle } from "lucide-react";
import { toast } from "sonner";
import { submitAvantiVisit } from "@/app/actions";
import { formatRedescuentoPercent } from "@/lib/commerce-flow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type AvantiCommerce = {
  id: string;
  businessName: string;
  nit: string;
  legalRep: string;
  legalRepEmail?: string | null;
  businessLine: string;
  redescuentoPct: number;
  complianceReviewedAt: string | null;
};

export function AvantiFieldValidationBoard({
  commerces,
}: {
  commerces: AvantiCommerce[];
}) {
  const router = useRouter();
  const [selectedCommerceId, setSelectedCommerceId] = useState<string | null>(commerces[0]?.id ?? null);
  const [verifiedLocal, setVerifiedLocal] = useState(false);
  const [verifiedRep, setVerifiedRep] = useState(false);
  const [verifiedAllowedActivity, setVerifiedAllowedActivity] = useState(false);
  const [notes, setNotes] = useState("");
  const [loadingAction, setLoadingAction] = useState<"approve" | "reject" | null>(null);

  const selectedCommerce = useMemo(
    () => commerces.find((commerce) => commerce.id === selectedCommerceId) ?? null,
    [commerces, selectedCommerceId],
  );

  useEffect(() => {
    setVerifiedLocal(false);
    setVerifiedRep(false);
    setVerifiedAllowedActivity(false);
    setNotes("");
    setLoadingAction(null);
  }, [selectedCommerceId]);

  async function handleSubmit(decision: "APPROVED" | "REJECTED") {
    if (!selectedCommerce) {
      toast.error("Seleccione un comercio para registrar la validación");
      return;
    }

    if (decision === "REJECTED" && !notes.trim()) {
      toast.error("Debe registrar las observaciones de la validación para rechazar el comercio");
      return;
    }

    setLoadingAction(decision === "APPROVED" ? "approve" : "reject");
    try {
      const result = await submitAvantiVisit({
        commerceId: selectedCommerce.id,
        decision,
        verifiedLocal,
        verifiedRep,
        verifiedAllowedActivity,
        notes,
      });

      if (!result.success) {
        throw new Error(result.error || "No se pudo guardar la validación");
      }

      toast.success(
        decision === "APPROVED"
          ? "Comercio listo para contrato"
          : "Comercio rechazado correctamente",
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar la validación");
    } finally {
      setLoadingAction(null);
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
          <CardTitle>Bandeja de Entrada del Supervisor de Contrato</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {commerces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
              No hay comercios pendientes para validación del supervisor de contrato.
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
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                      Validación pendiente
                      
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
          <CardTitle>Formulario de Validación</CardTitle>
        </CardHeader>
        <CardContent>
          {!selectedCommerce ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Seleccione un comercio para diligenciar la validación del supervisor de contrato.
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

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <MapPinned className="h-4 w-4 text-primary" />
                  Validación supervisor del contrato
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Complete los criterios obligatorios y registre las observaciones de la revisión.
                </p>

                <div className="mt-4 space-y-4">
                  <label className="flex items-start gap-3 rounded-lg border border-border p-3">
                    <input
                      type="checkbox"
                      checked={verifiedLocal}
                      onChange={(event) => setVerifiedLocal(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border"
                    />
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        Local físico verificado y existente
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Confirma la existencia y ubicación del punto físico mediante la documentación y soportes validados.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-lg border border-border p-3">
                    <input
                      type="checkbox"
                      checked={verifiedRep}
                      onChange={(event) => setVerifiedRep(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border"
                    />
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        La capacidad operativa del comercio es adecuada
                      </div>
                      <div className="text-xs text-muted-foreground">
                        El comercio cuenta con las condiciones operativas para atender clientes financiados
                        (infraestructura, inventario, personal o capacidad de prestación del servicio).
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-lg border border-border p-3">
                    <input
                      type="checkbox"
                      checked={verifiedAllowedActivity}
                      onChange={(event) => setVerifiedAllowedActivity(event.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-border"
                    />
                    <div>
                      <div className="text-sm font-medium text-foreground">
                        La actividad se relaciona con la autorizada para financiar por el canon
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Confirma que la actividad del comercio aplica dentro de las líneas autorizadas para financiación.
                      </div>
                    </div>
                  </label>

                  <div>
                    <label
                      htmlFor={`avanti-notes-${selectedCommerce.id}`}
                      className="text-sm font-medium text-foreground"
                    >
                      Otras observaciones de la validación
                    </label>
                    <Textarea
                      id={`avanti-notes-${selectedCommerce.id}`}
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      placeholder="Registre hallazgos, novedades o contexto relevante de la validación del contrato."
                      className="mt-2 min-h-[120px]"
                      disabled={loadingAction !== null}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => handleSubmit("REJECTED")}
                  disabled={loadingAction !== null}
                >
                  <XCircle className="h-4 w-4" />
                  {loadingAction === "reject" ? "Rechazando..." : "Rechazar"}
                </Button>
                <Button
                  type="button"
                  onClick={() => handleSubmit("APPROVED")}
                  disabled={
                    loadingAction !== null || !verifiedLocal || !verifiedRep || !verifiedAllowedActivity
                  }
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {loadingAction === "approve" ? "Aprobando expediente..." : "Aprobar Expediente"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
