"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { generateOtp, getClientPortfolio } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

type PortfolioResult = Awaited<ReturnType<typeof getClientPortfolio>>;

export function CustomerPortal({
  mode,
  initialPortfolio,
}: {
  mode: "lookup" | "self";
  initialPortfolio?: PortfolioResult | null;
}) {
  const [cc, setCc] = useState("");
  const [loading, setLoading] = useState(false);
  const [portfolio, setPortfolio] = useState<PortfolioResult | null>(
    initialPortfolio ?? null,
  );
  const [otp, setOtp] = useState<{ code: string | null; expiresAt: string } | null>(null);

  async function fetchPortfolio() {
    setLoading(true);
    const res = await getClientPortfolio(cc);
    setLoading(false);

    if (!res.success) {
      toast.error(res.error || "Error");
      setPortfolio(res);
      return;
    }

    setPortfolio(res);
  }

  const client = portfolio && portfolio.success ? portfolio.client : null;

  const nextInstallment = useMemo(() => {
    const loan = client?.loans?.[0];
    if (!loan) return null;
    return loan.installments.find((i) => i.status === "PENDING") ?? null;
  }, [client]);

  async function handleOtp() {
    if (!client) return;
    const res = await generateOtp(client.id);
    if (!res.success) {
      toast.error(res.error || "No se pudo generar OTP");
      return;
    }
    setOtp({ code: res.code, expiresAt: res.expiresAt });
    toast.success("OTP generado");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Estado de cuenta + PSE (Simulado)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {mode === "lookup" && (
          <div className="grid md:grid-cols-[1fr_auto] gap-3 items-end">
            <div className="grid gap-2">
              <Label htmlFor="cc">CC del cliente</Label>
              <Input
                id="cc"
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                inputMode="numeric"
              />
            </div>
            <Button onClick={fetchPortfolio} disabled={loading || !cc.trim()}>
              {loading ? "Buscando..." : "Buscar"}
            </Button>
          </div>
        )}

        {client && (
          <div className="grid gap-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-semibold text-foreground">{client.fullName}</div>
              <Badge variant="outline" className="font-mono">
                {client.cc}
              </Badge>
            </div>

            <div className="grid md:grid-cols-3 gap-3 text-sm">
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground">Créditos</div>
                <div className="font-semibold">{client.loans.length}</div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground">Último score</div>
                <div className="font-semibold">{client.creditChecks[0]?.score ?? "N/A"}</div>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground">Decisión</div>
                <div className="font-semibold">{client.creditChecks[0]?.decision ?? "N/A"}</div>
              </div>
            </div>

            {client.loans[0] ? (
              <div className="grid gap-2">
                <div className="text-sm text-muted-foreground">
                  Cupo aprobado:{" "}
                  <span className="font-mono">
                    ${Number(client.loans[0].approvedLimit).toLocaleString("es-CO")}
                  </span>
                </div>

                {nextInstallment ? (
                  <div className="rounded-lg border border-border p-3 grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>Cuota #{nextInstallment.number}</Badge>
                      <Badge variant="secondary">
                        ${Number(nextInstallment.total).toLocaleString("es-CO")}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button asChild>
                        <Link href={`/b2c/pse?installmentId=${encodeURIComponent(nextInstallment.id)}`}>
                          Pagar por PSE
                        </Link>
                      </Button>
                      <Button variant="secondary" onClick={handleOtp}>
                        Generar Token Dinámico (OTP)
                      </Button>
                    </div>
                    {otp && (
                      <div className="text-sm text-muted-foreground">
                        OTP: <span className="font-mono">{otp.code ?? "enviado (oculto)"}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">No hay cuotas pendientes.</div>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">El cliente no tiene créditos aún.</div>
            )}
          </div>
        )}

        {portfolio && !portfolio.success && (
          <div className="text-sm text-destructive">{portfolio.error}</div>
        )}
      </CardContent>
    </Card>
  );
}
