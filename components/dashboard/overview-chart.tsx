"use client"

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Pie, PieChart, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#2563eb", "#22c55e", "#ef4444", "#06b6d4"] as const;

const STATUS_BY_NAME: Record<string, "APPROVED" | "PENDING" | "REJECTED" | undefined> = {
  Aprobado: "APPROVED",
  Pendiente: "PENDING",
  Rechazado: "REJECTED",
};

type ChartDatum = {
  name: string;
  value: number;
};

interface OverviewChartProps {
  data: ChartDatum[];
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function OverviewChart({ data }: OverviewChartProps) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const total = data.reduce((acc, item) => acc + (Number.isFinite(item.value) ? item.value : 0), 0);

  const enriched = data.map((d, index) => {
    const percent = total > 0 ? d.value / total : 0;
    return {
      ...d,
      percent,
      color: COLORS[index % COLORS.length],
      status: STATUS_BY_NAME[d.name],
    };
  });

  const handleNavigate = (name: string) => {
    const status = STATUS_BY_NAME[name];
    if (!status) return;
    router.push(`/commerces?status=${status}`);
  };

  return (
    <div className="w-full">
      <div className="w-full h-[260px] sm:h-[350px] overflow-hidden">
        {!mounted ? <div className="h-full w-full" /> : null}
        {mounted ? (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
            <Pie
              data={enriched}
              cx="50%"
              cy="50%"
              innerRadius="45%"
              outerRadius="85%"
              paddingAngle={4}
              dataKey="value"
              labelLine={false}
              label={(props: { percent?: number; x?: number; y?: number }) => {
                const p = props.percent ?? 0;
                if (p < 0.08) return null;
                return (
                  <text
                    x={props.x}
                    y={props.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12}
                    fontWeight={600}
                    fill="hsl(var(--foreground))"
                  >
                    {formatPercent(p)}
                  </text>
                );
              }}
              onClick={(slice: { name?: string }) => {
                if (!slice?.name) return;
                handleNavigate(slice.name);
              }}
            >
              {enriched.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color}
                  onClick={() => handleNavigate(entry.name)}
                  style={{ cursor: entry.status ? "pointer" : "default" }}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0]?.payload as { name: string; value: number; percent?: number } | undefined;
                if (!p) return null;
                return (
                  <div className="rounded-lg border border-border bg-background px-3 py-2 shadow-sm">
                    <div className="text-sm font-semibold text-foreground">{p.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {p.value} ({formatPercent(p.percent ?? 0)})
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {enriched.map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={() => handleNavigate(item.name)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-sm text-foreground shadow-sm hover:bg-muted"
            style={{ cursor: item.status ? "pointer" : "default" }}
          >
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: item.color }} />
            <span className="font-medium">{item.name}</span>
            <span className="text-muted-foreground">
              {formatPercent(item.percent)} ({item.value})
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
