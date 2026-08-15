"use client";

import { Eye } from "lucide-react";
import { getRoleLabel } from "@/lib/ui-copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function TicketDetailDialog({
  subject,
  description,
  createdAtLabel,
  userName,
  userEmail,
  userRole,
}: {
  subject: string;
  description: string;
  createdAtLabel: string;
  userName: string;
  userEmail: string;
  userRole: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          title="Ver detalle del requerimiento"
          aria-label={`Ver detalle del requerimiento ${subject}`}
        >
          <Eye className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="space-y-2">
          <DialogTitle>Detalle del Requerimiento</DialogTitle>
          <DialogDescription>
            Revisa la información completa reportada por el usuario.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Asunto</p>
            <p className="mt-2 text-base font-medium text-foreground">{subject}</p>
          </div>

          <div className="grid gap-4 rounded-xl border border-border bg-background p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Fecha de radicación
              </p>
              <p className="mt-2 text-sm text-foreground">{createdAtLabel}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Usuario que reportó
              </p>
              <p className="mt-2 text-sm font-medium text-foreground">{userName}</p>
              <p className="text-xs text-muted-foreground">
                {userEmail} · {getRoleLabel(userRole)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Descripción</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{description}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
