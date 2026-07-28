"use client";

import { Eye } from "lucide-react";
import { getAvantiStatusLabel } from "@/lib/commerce-flow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function AvantiVisitDetailDialog({
  businessName,
  nit,
  avantiStatus,
  legalRep,
  businessLine,
  updatedAtLabel,
  verifiedLocal,
  verifiedRep,
  verifiedExperience,
  notes,
  triggerLabel,
}: {
  businessName: string;
  nit: string;
  avantiStatus: string;
  legalRep: string;
  businessLine: string;
  updatedAtLabel: string;
  verifiedLocal: boolean;
  verifiedRep: boolean;
  verifiedExperience: boolean;
  notes?: string | null;
  triggerLabel?: string;
}) {
  const useLabelTrigger = Boolean(triggerLabel?.trim());

  return (
    <Dialog>
      <DialogTrigger asChild>
        {useLabelTrigger ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            aria-label={`${triggerLabel} de ${businessName}`}
          >
            <Eye className="h-4 w-4" />
            {triggerLabel}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label={`Ver detalle de la validacion de ${businessName}`}
          >
            <Eye className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Detalle de Validación - Supervisor del Contrato</DialogTitle>
          <DialogDescription>
            Revise la informacion registrada durante la validacion del supervisor de contrato.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Comercio</p>
              <p className="mt-2 text-sm font-semibold text-foreground">{businessName}</p>
              <p className="text-xs text-muted-foreground">{nit}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Estado de validacion</p>
              <div className="mt-2">
                <Badge variant="outline">{getAvantiStatusLabel(avantiStatus)}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Actualizado: {updatedAtLabel}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Representante legal</p>
              <p className="mt-2 text-sm text-foreground">{legalRep}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Actividad económica</p>
              <p className="mt-2 text-sm text-foreground">{businessLine}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    Cumple
                  </Badge>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Validación de Local Físico</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      Se constató la existencia del establecimiento mediante registro fotográfico de fachada e interiores adjuntos.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    Cumple
                  </Badge>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Capacidad Operativa Adecuada</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      El comercio cuenta con la infraestructura tecnológica y el personal requerido para soportar el flujo transaccional proyectado.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-4">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    Cumple
                  </Badge>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">Actividad Autorizada por el Canon</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">
                      La actividad económica registrada en el RUT coincide estrictamente con los servicios validados en la visita técnica.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Otras observaciones de la visita
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">
              {notes?.trim() ? notes : "No se registraron observaciones para esta validacion."}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
