"use client";

import { useState } from "react";
import { toast } from "sonner";
import { runDatacreditoSimulation } from "@/app/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CommerceOption = { id: string; businessName: string };

type Result =
  | null
  | {
      success: boolean;
      error?: string;
      decision?: string;
      score?: number;
      hasDefaults?: boolean;
      approvedLimit?: number | null;
      loanId?: string;
    };

export function ExpressCreditForm({
  role,
  commerceId,
  commerces,
}: {
  role: string;
  commerceId?: string;
  commerces: CommerceOption[];
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result>(null);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    const res = await runDatacreditoSimulation(formData);
    setLoading(false);

    if (!res.success) {
      toast.error(res.error || "Error");
      setResult(res);
      return;
    }

    setResult(res);

    if (res.decision === "APPROVED") {
      toast.success("Aprobado automáticamente (Datacrédito simulado)");
      return;
    }

    toast.error("No aprobado (Datacrédito simulado)");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Proceso Datacrédito (Simulado)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <form action={handleSubmit} className="grid gap-4">
          {(role === "ADMIN" || role === "OPERADOR") && (
            <div className="grid gap-2">
              <Label>Comercio</Label>
              <Select name="commerceId" defaultValue={commerces[0]?.id}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccione un comercio" />
                </SelectTrigger>
                <SelectContent>
                  {commerces.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.businessName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {role === "COMERCIO" && (
            <input type="hidden" name="commerceId" value={commerceId ?? ""} />
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="clientCc">CC</Label>
              <Input id="clientCc" name="clientCc" required inputMode="numeric" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="fullName">Nombre completo</Label>
              <Input id="fullName" name="fullName" required />
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="requestedAmount">Monto solicitado</Label>
              <Input id="requestedAmount" name="requestedAmount" required inputMode="decimal" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="termMonths">Plazo (meses)</Label>
              <Input id="termMonths" name="termMonths" required inputMode="numeric" placeholder="12" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Celular (opcional)</Label>
              <Input id="phone" name="phone" inputMode="tel" />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={loading}>
              {loading ? "Consultando..." : "Consultar y Decidir"}
            </Button>
          </div>
        </form>

        {result && (
          <div className="rounded-xl border border-border p-4 bg-background">
            {result.success ? (
              <div className="grid gap-2">
                <div className="flex flex-wrap gap-2 items-center">
                  <Badge variant={result.decision === "APPROVED" ? "default" : "destructive"}>
                    {result.decision === "APPROVED" ? "Aprobado" : "Rechazado"}
                  </Badge>
                  <Badge variant="secondary">Score: {result.score}</Badge>
                  <Badge variant="outline">
                    Mora activa: {result.hasDefaults ? "Sí" : "No"}
                  </Badge>
                </div>

                <div className="text-sm text-muted-foreground">
                  Cupo aprobado:{" "}
                  <span className="font-mono">
                    {result.approvedLimit ? `$${result.approvedLimit.toLocaleString("es-CO")}` : "N/A"}
                  </span>
                </div>

                {result.loanId && (
                  <div className="text-sm text-muted-foreground">
                    Loan ID: <span className="font-mono">{result.loanId}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-destructive">{result.error || "Error"}</div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
