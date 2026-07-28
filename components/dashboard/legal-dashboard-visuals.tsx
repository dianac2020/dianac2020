"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type DecisionDatum = {
  name: string;
  value: number;
  color: string;
};

type RejectionReasonDatum = {
  name: string;
  value: number;
  color: string;
};

interface LegalDashboardVisualsProps {
  decisions: DecisionDatum[];
  rejectionReasons: RejectionReasonDatum[];
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function LegalDashboardVisuals({
  decisions,
  rejectionReasons,
}: LegalDashboardVisualsProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const totalDecisions = decisions.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="flex flex-col gap-5 xl:flex-row">
      <Card className="xl:basis-[40%]">
        <CardHeader className="pb-2">
          <CardTitle>Distribución de Dictámenes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-[320px] w-full">
            {!mounted ? <div className="h-full w-full" /> : null}
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                  <Pie
                    data={decisions}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="58%"
                    outerRadius="82%"
                    paddingAngle={4}
                    labelLine={false}
                    label={(props: { percent?: number; x?: number; y?: number }) => {
                      const percent = props.percent ?? 0;
                      if (percent < 0.08) return null;
                      return (
                        <text
                          x={props.x}
                          y={props.y}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={12}
                          fontWeight={700}
                          fill="hsl(var(--foreground))"
                        >
                          {formatPercent(percent)}
                        </text>
                      );
                    }}
                  >
                    {decisions.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number | string | undefined) => Number(value ?? 0)}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const point = payload[0]?.payload as DecisionDatum | undefined;
                      if (!point) return null;

                      return (
                        <div className="rounded-xl border border-border bg-background px-3 py-2 shadow-sm">
                          <div className="text-sm font-semibold text-foreground">{point.name}</div>
                          <div className="text-xs text-muted-foreground">{point.value} expedientes</div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>

          <div className="grid gap-2">
            {decisions.map((item) => {
              const percent = totalDecisions > 0 ? item.value / totalDecisions : 0;

              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-sm font-medium text-foreground">{item.name}</span>
                  </div>
                  <span className="text-sm font-semibold text-muted-foreground">
                    {item.value} · {formatPercent(percent)}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="xl:basis-[60%]">
        <CardHeader className="pb-2">
          <CardTitle>Principales Motivos de Rechazo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-[320px] w-full">
            {!mounted ? <div className="h-full w-full" /> : null}
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={rejectionReasons}
                  layout="vertical"
                  margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
                >
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={170}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 12, fill: "hsl(var(--foreground))", fontWeight: 600 }}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(37, 99, 235, 0.06)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const point = payload[0]?.payload as RejectionReasonDatum | undefined;
                      if (!point) return null;

                      return (
                        <div className="rounded-xl border border-border bg-background px-3 py-2 shadow-sm">
                          <div className="text-sm font-semibold text-foreground">{point.name}</div>
                          <div className="text-xs text-muted-foreground">{point.value} expedientes</div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={26}>
                    {rejectionReasons.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : null}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {rejectionReasons.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-border bg-background px-3 py-3"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Motivo
                  </span>
                </div>
                <p className="mt-2 text-sm font-medium text-foreground">{item.name}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{item.value} casos</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
