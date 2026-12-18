"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { ArrowRight, PieChart as PieIcon, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--muted-foreground))",
];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-overlay text-xs space-y-0.5">
      <div className="font-semibold text-foreground">{d.name}</div>
      <div className="text-muted-foreground tabular-nums">
        {d.value} leads · {d.payload.pct}%
      </div>
    </div>
  );
}

export function LeadSourceCard({ leadSources = [], loading = false }) {
  const [view, setView] = useState("chart");

  const data = useMemo(() => {
    if (!leadSources?.length) return [];
    const total = leadSources.reduce((s, x) => s + Number(x.count || 0), 0);
    return leadSources
      .filter((x) => Number(x.count || 0) > 0)
      .sort((a, b) => Number(b.count) - Number(a.count))
      .slice(0, 6)
      .map((x) => ({
        name: x.label || x.source || "Unknown",
        value: Number(x.count || 0),
        pct: total > 0 ? Math.round((Number(x.count) * 100) / total) : 0,
      }));
  }, [leadSources]);

  const hasData = data.length > 0;

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
        <div>
          <h2 className="text-sm font-semibold text-foreground tracking-tight">
            Lead Source Attribution
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Where your leads are coming from
          </p>
        </div>
        <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setView("chart")}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors",
              view === "chart"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <PieIcon className="h-3 w-3" />
            Chart
          </button>
          <button
            type="button"
            onClick={() => setView("table")}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors",
              view === "table"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <TrendingUp className="h-3 w-3" />
            Breakdown
          </button>
        </div>
      </div>

      {loading && !hasData ? (
        <div className="h-52 w-full rounded-lg bg-muted/40 animate-pulse" />
      ) : !hasData ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-8">
          <PieIcon className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-xs font-medium text-foreground">No source data yet</p>
          <p className="text-[11px] text-muted-foreground">
            Add leads with a source tag to see attribution.
          </p>
        </div>
      ) : view === "chart" ? (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(value) => (
                  <span className="text-[11px] text-muted-foreground">{value}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="space-y-2 flex-1">
          {data.map((item, idx) => (
            <div key={item.name} className="flex items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: COLORS[idx % COLORS.length] }}
              />
              <span className="text-xs text-foreground font-medium flex-1 truncate">
                {item.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${item.pct}%`,
                      backgroundColor: COLORS[idx % COLORS.length],
                    }}
                  />
                </div>
                <span className="text-[11px] font-mono text-muted-foreground w-8 text-right tabular-nums">
                  {item.pct}%
                </span>
                <span className="text-[11px] font-mono font-semibold text-foreground w-8 text-right tabular-nums">
                  {item.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <span className="text-muted-foreground tabular-nums">
          {data.reduce((s, x) => s + x.value, 0)} total leads tracked
        </span>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Source Report
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
