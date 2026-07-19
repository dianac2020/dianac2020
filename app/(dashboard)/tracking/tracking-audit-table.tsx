'use client'

import { useState } from "react";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { COMMERCE_STATUS_CHANGES_REQUIRED } from "@/lib/commerce-flow";

export type TrackingAuditItem = {
  id: string;
  nit: string;
  businessName: string;
  status: string;
  statusLabel: string;
  stageLabel: string;
  stageBadgeClassName: string;
  observation: string;
};

function getStatusBadgeClassName(status: string) {
  if (status === "APPROVED" || status === "ACTIVE") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }

  if (status === COMMERCE_STATUS_CHANGES_REQUIRED) {
    return "bg-sky-50 text-sky-800 border-sky-200";
  }

  if (status === "REJECTED") {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }

  return "bg-amber-50 text-amber-900 border-amber-200";
}

export function TrackingAuditTable({ items }: { items: TrackingAuditItem[] }) {
  const [selectedItem, setSelectedItem] = useState<TrackingAuditItem | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no tienes trámites en seguimiento. Cuando una radicación empiece a avanzar por cumplimiento,
        aquí podrás revisar el estado, la etapa actual y las observaciones del proceso.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 sm:hidden">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="space-y-3 p-4">
              <div className="grid gap-1">
                <span className="font-semibold text-foreground">{item.businessName}</span>
                <span className="text-sm font-mono text-muted-foreground">{item.nit}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className={getStatusBadgeClassName(item.status)}>
                  {item.statusLabel}
                </Badge>
                <Badge variant="outline" className={item.stageBadgeClassName}>
                  {item.stageLabel}
                </Badge>
              </div>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedItem(item)}>
                <Eye className="h-4 w-4" />
                Ver observaciones
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="hidden overflow-x-auto sm:block">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <TableHead>Comercio</TableHead>
              <TableHead>NIT</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Etapa Actual</TableHead>
              <TableHead>Observaciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">{item.businessName}</TableCell>
                <TableCell className="font-mono text-sm">{item.nit}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={getStatusBadgeClassName(item.status)}>
                    {item.statusLabel}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={item.stageBadgeClassName}>
                    {item.stageLabel}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedItem(item)}>
                    <Eye className="h-4 w-4" />
                    Ver observaciones
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={selectedItem !== null} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Observaciones del trámite</DialogTitle>
            <DialogDescription>
              {selectedItem ? `${selectedItem.businessName} · ${selectedItem.nit}` : "Seguimiento de radicación"}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm leading-6 text-foreground">
            {selectedItem?.observation}
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setSelectedItem(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
