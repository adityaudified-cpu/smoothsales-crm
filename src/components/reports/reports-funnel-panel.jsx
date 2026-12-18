"use client";

import React from "react";
import { AlertCircle, Filter, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReportPanel } from "./reports-breakdown-charts";
import { fmtN } from "./reports-formatters";

const FUNNEL_PALETTE = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(206 64% 36%)",
  "hsl(var(--chart-5))",
  "hsl(var(--success))",
];

export function ReportsFunnelPanel({ funnel = {} }) {
  const steps = funnel?.progression || [];
  const dropOffs = funnel?.dropOffs || [];
  const topCount = steps[0]?.count || 0;
  const overall = Number(funnel?.overallConversionPct || 0);

  return (
    <ReportPanel
      icon={Filter}
      title="Lead Conversion Funnel"
      subtitle="Cumulative pipeline progression from creation to deal won — exit outcomes shown separately"
      action={
        <div className="text-right">
          <span className="text-lg font-bold font-mono text-success tabular-nums">{overall}%</span>
          <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
            End-to-end win rate
          </span>
        </div>
      }
    >
      {topCount === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">
          No leads found in this period to build the conversion funnel.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Progression Stages — tapering funnel bars */}
          <ol className="lg:col-span-8 space-y-1.5">
            {steps.map((step, idx) => {
              const barWidth = step.count > 0 ? Math.max(8, step.pctOfTop) : 0;
              // Taper: each bar is slightly narrower than the previous
              const maxWidth = 100 - idx * 2;
              const clampedWidth = Math.min(barWidth, maxWidth);
              const color = FUNNEL_PALETTE[Math.min(idx, FUNNEL_PALETTE.length - 1)];
              const nextStep = steps[idx + 1];
              return (
                <React.Fragment key={step.key}>
                  <li className="space-y-1">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-medium text-foreground truncate">{step.label}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        {idx > 0 && step.dropOffPct > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                            <TrendingDown className="h-3 w-3 text-destructive/80" />
                            -{step.dropOffPct}% step drop
                          </span>
                        )}
                        <span className="font-semibold text-foreground">{fmtN(step.count)}</span>
                        <span className="text-[11px] text-muted-foreground w-11 text-right">
                          {step.pctOfTop}%
                        </span>
                      </div>
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-muted overflow-hidden flex items-center">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${clampedWidth}%`, backgroundColor: color, opacity: 0.88 }}
                      />
                    </div>
                  </li>
                  {/* Conversion badge between steps */}
                  {nextStep && step.count > 0 && (
                    <div className="flex items-center gap-2 pl-4">
                      <div className="h-3 w-px bg-border ml-0.5" />
                      <span className="text-[10px] font-semibold text-muted-foreground tabular-nums">
                        {Math.round((nextStep.count / step.count) * 100)}% converted
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </ol>

          {/* Separated Pipeline Exits & Untouched Outcomes */}
          <div className="lg:col-span-4 rounded-lg border border-border bg-background/60 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <AlertCircle className="h-3.5 w-3.5 text-destructive" />
              Pipeline Exits &amp; Idle Leads
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Separated from active funnel progression so loss and untouched buckets never distort stage conversion rates.
            </p>
            <div className="space-y-2 pt-1">
              {dropOffs.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs"
                >
                  <span className="font-medium text-foreground">{item.label}</span>
                  <span className="font-mono tabular-nums">
                    <strong className={cn(item.key === "LOST" ? "text-destructive" : "text-foreground")}>
                      {fmtN(item.count)}
                    </strong>
                    <span className="text-muted-foreground text-[11px] ml-1.5">({item.percentage}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ReportPanel>
  );
}
