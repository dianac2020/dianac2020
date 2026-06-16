"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createPsePayment } from "@/app/actions";

export function PseCheckout({
  installmentId,
  amount,
}: {
  installmentId: string;
  amount: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSimulatePayment() {
    setLoading(true);
    const fd = new FormData();
    fd.set("installmentId", installmentId);
    fd.set("amount", String(amount));
    const result = await createPsePayment(fd);
    setLoading(false);

    if (!result.success) {
      toast.error(result.error || "Error al procesar PSE");
      return;
    }

    toast.success("Pago aprobado (simulado)");
    router.push("/b2c");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pasarela de pago (Próximamente)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-muted-foreground">
          En el demo, este flujo simula el paso previo a integrar Wompi/PayU.
        </div>

        <div className="rounded-xl border border-border p-4 bg-background space-y-2">
          <div className="text-sm text-muted-foreground">Valor a pagar</div>
          <div className="text-2xl font-bold text-foreground">
            ${amount.toLocaleString("es-CO")}
          </div>
          <div className="text-sm text-muted-foreground">
            Selección de banco / autenticación PSE: próximamente.
          </div>
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          <Button variant="secondary" onClick={() => router.push("/b2c")}>
            Volver
          </Button>
          <Button onClick={handleSimulatePayment} disabled={loading}>
            {loading ? "Procesando..." : "Simular pago aprobado"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

