"use client";

import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function RejectionReasonDialog({
  rejectionReason,
}: {
  rejectionReason?: string | null;
}) {
  const normalizedReason = rejectionReason?.trim();

  if (!normalizedReason) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="flex w-full max-w-[280px] items-center gap-2">
      <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
        {normalizedReason}
      </span>
      <Dialog>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            aria-label="Ver motivo de rechazo"
          >
            <Eye className="h-4 w-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Motivo de rechazo</DialogTitle>
            <DialogDescription>
              Consulte el detalle completo registrado por el oficial de cumplimiento.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto rounded-md border border-border bg-muted/20 p-4 text-sm leading-6 text-foreground">
            {normalizedReason}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
