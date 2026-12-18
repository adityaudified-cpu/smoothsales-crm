"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Kanban, Layers } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatINRCompact } from "@/lib/dashboard-formatters";
import { STAGE_FROM_API } from "@/lib/api/mappers";
import { cn } from "@/lib/utils";

export function PipelineFunnelCard({
  leadFunnel = [],
  dealPipeline = [],
  kpis = null,
  loading = false,
}) {
  const [view, setView] = useState("deals");

  const maxLeadCount = leadFunnel.reduce((max, s) => Math.max(max, Number(s.count || 0)), 1);
  const maxDealCount = dealPipeline.reduce((max, s) => Math.max(max, Number(s.count || 0)), 1);
  const stalledCount = Number(kpis?.stalledDealsCount ?? 0);

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Pipeline &amp; Stage Funnel
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {view === "deals"
                ? `Open ${formatINRCompact(kpis?.openPipelineValue)} · Weighted ${formatINRCompact(kpis?.weightedPipelineValue)}`
                : `${kpis?.totalLeads ?? 0} total leads across lifecycle stages`}
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView("deals")}
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium transition-colors",
                view === "deals"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Kanban className="h-3 w-3" />
              Deals
            </button>
            <button
              type="button"
              onClick={() => setView("leads")}
              className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded-md font-medium transition-colors",
                view === "leads"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Layers className="h-3 w-3" />
              Leads
            </button>
          </div>
        </div>

        {loading && leadFunnel.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-8 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : view === "deals" ? (
          <div className="space-y-2">
            {dealPipeline.map((item) => {
              const widthPct = Math.max(
                item.count > 0 ? 8 : 0,
                Math.round((Number(item.count || 0) * 100) / maxDealCount)
              );
              const isWon = item.stage === "DEAL_WON";
              const isLost = item.stage === "DEAL_LOST";
              return (
                <Link
                  key={item.stage}
                  href="/deals"
                  className="block rounded-lg p-2 hover:bg-secondary/60 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                      {item.label}
                      <span className="text-[11px] text-muted-foreground ml-1.5 font-mono">
                        ({item.probability}%)
                      </span>
                    </span>
                    <span className="font-mono text-xs tabular-nums shrink-0 text-foreground">
                      <strong>{item.count}</strong>
                      <span className="text-muted-foreground"> · {formatINRCompact(item.value)}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isWon
                          ? "bg-success"
                          : isLost
                          ? "bg-destructive/75"
                          : "bg-primary"
                      )}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {leadFunnel.map((item) => {
              const widthPct = Math.max(
                item.count > 0 ? 8 : 0,
                Math.round((Number(item.count || 0) * 100) / maxLeadCount)
              );
              const stageLabel = STAGE_FROM_API[item.stage] || item.label;
              const isBooked = item.stage === "BOOKED";
              return (
                <Link
                  key={item.stage}
                  href={`/leads/active?stage=${encodeURIComponent(stageLabel)}`}
                  className="block rounded-lg p-1.5 hover:bg-secondary/60 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                      {item.label}
                    </span>
                    <span className="font-mono text-xs tabular-nums shrink-0 text-foreground">
                      <strong>{item.count}</strong>
                      <span className="text-muted-foreground"> ({item.percentage}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isBooked ? "bg-success" : "bg-primary"
                      )}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 text-muted-foreground tabular-nums whitespace-nowrap">
          <span>
            Win rate: <strong className="text-foreground font-mono">{kpis?.dealWinRate ?? 0}%</strong>
          </span>
          {stalledCount > 0 ? (
            <span className="text-destructive font-medium font-mono">
              {stalledCount} stalled
            </span>
          ) : null}
        </div>
        <Link
          href={view === "deals" ? "/deals" : "/leads/active"}
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline whitespace-nowrap"
        >
          {view === "deals" ? "Deal Board" : "Manage Leads"}
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
