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

type TrackingItem = {
  id: string;
  nit: string;
  businessName: string;
  statusLabel: string;
  stageLabel: string;
  observation: string;
};

export function AdvisorTrackingTable({ items }: { items: TrackingItem[] }) {
  const [selected, setSelected] = useState<TrackingItem | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
        Aún no tienes radicaciones asociadas a tu sesión. Cuando registres un comercio, aquí podrás
        seguir su avance en validación jurídica, visita técnica y contratación.
      </div>
    );
  }

  return (
    <>
      <div className="sm:hidden space-y-3">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">{item.businessName}</div>
                  <div className="text-sm font-mono text-muted-foreground">{item.nit}</div>
                </div>
                <Badge variant="outline">{item.statusLabel}</Badge>
              </div>
              <Badge variant="secondary">{item.stageLabel}</Badge>
              <div>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelected(item)}>
                  <Eye className="h-4 w-4" />
                  Ver observaciones
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="hidden sm:block overflow-x-auto">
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
                  <Badge variant="outline">{item.statusLabel}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{item.stageLabel}</Badge>
                </TableCell>
                <TableCell>
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelected(item)}>
                    <Eye className="h-4 w-4" />
                    Ver observaciones
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Observaciones del trámite</DialogTitle>
            <DialogDescription>
              {selected ? `${selected.businessName} · ${selected.nit}` : "Seguimiento de radicación"}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-border bg-muted/20 p-4 text-sm leading-6 text-foreground">
            {selected?.observation}
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setSelected(null)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
