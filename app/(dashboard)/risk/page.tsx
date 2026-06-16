import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export default async function RiskPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/overview");

  const checks = await prisma.creditBureauCheck.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { client: true },
  });

  const approved = checks.filter((c) => c.decision === "APPROVED").length;
  const rejected = checks.filter((c) => c.decision !== "APPROVED").length;
  const avgScore = checks.length
    ? Math.round(checks.reduce((acc, c) => acc + c.score, 0) / checks.length)
    : 0;

  const riskValue = checks.length ? clamp(((avgScore - 450) / 350) * 100, 0, 100) : 0;

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold tracking-tight text-foreground">Riesgo</h2>

      <Card>
        <CardHeader>
          <CardTitle>Termómetro de Riesgo (Datacrédito simulado)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Promedio score: {avgScore || "N/A"}</Badge>
            <Badge>Aprobados: {approved}</Badge>
            <Badge variant="destructive">Rechazados: {rejected}</Badge>
          </div>
          <Progress value={riskValue} />
          <div className="text-sm text-muted-foreground">
            Regla demo: aprueba si score ≥ 650 y sin mora activa.
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Últimas consultas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="hidden sm:block overflow-x-auto w-full">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>CC</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Mora</TableHead>
                  <TableHead>Decisión</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {checks.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.client.fullName}</TableCell>
                    <TableCell className="font-mono text-sm">{c.client.cc}</TableCell>
                    <TableCell>{c.score}</TableCell>
                    <TableCell>{c.hasDefaults ? "Sí" : "No"}</TableCell>
                    <TableCell>
                      <Badge variant={c.decision === "APPROVED" ? "default" : "destructive"}>
                        {c.decision === "APPROVED" ? "Aprobado" : "Rechazado"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden space-y-3">
            {checks.map((c) => (
              <div key={c.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                <div className="font-semibold text-foreground truncate">{c.client.fullName}</div>
                <div className="mt-1 text-sm text-muted-foreground font-mono truncate">{c.client.cc}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="secondary">Score: {c.score}</Badge>
                  <Badge variant="outline">Mora: {c.hasDefaults ? "Sí" : "No"}</Badge>
                  <Badge variant={c.decision === "APPROVED" ? "default" : "destructive"}>
                    {c.decision === "APPROVED" ? "Aprobado" : "Rechazado"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
