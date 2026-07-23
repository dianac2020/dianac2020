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

function getBooleanLabel(value: boolean) {
  return value ? "Sí" : "No";
}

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
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          aria-label={`Ver detalle de la validacion de ${businessName}`}
        >
          <Eye className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Detalle Validacion Supervisor del Contrato</DialogTitle>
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

          <div className="grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Local físico</p>
              <p className="mt-2 text-sm font-medium text-foreground">{getBooleanLabel(verifiedLocal)}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Capacidad operativa adecuada
              </p>
              <p className="mt-2 text-sm font-medium text-foreground">{getBooleanLabel(verifiedRep)}</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Actividad autorizada por el canon
              </p>
              <p className="mt-2 text-sm font-medium text-foreground">{getBooleanLabel(verifiedExperience)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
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
