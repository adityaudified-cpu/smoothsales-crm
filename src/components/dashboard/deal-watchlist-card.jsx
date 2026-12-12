"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Briefcase, CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatINRCompact } from "@/lib/dashboard-formatters";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

function formatCloseLabel(deal) {
  if (deal.rotting) {
    return `${deal.daysStale}d stale`;
  }
  if (deal.expectedCloseDate) {
    return `Close ${deal.expectedCloseDate}`;
  }
  return `${deal.probability}% prob`;
}

export function DealWatchlistCard({
  deals = [],
  stalledDealsCount = 0,
  loading = false,
}) {
  return (
    <Card className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Open Deals &amp; Stalled Alerts
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {stalledDealsCount > 0
                ? `${stalledDealsCount} deal${stalledDealsCount === 1 ? "" : "s"} idle 14d+ or past close date`
                : "Prioritized active deals by urgency & value"}
            </p>
          </div>
          {stalledDealsCount > 0 ? (
            <Badge
              variant="outline"
              className="text-[10px] h-5 px-2 bg-destructive/10 text-destructive border-destructive/20 font-semibold gap-1"
            >
              <AlertTriangle className="h-3 w-3" />
              {stalledDealsCount} Stalled
            </Badge>
          ) : null}
        </div>

        {loading && deals.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : deals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
            <Briefcase className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-foreground">
              No active deals in pipeline
            </p>
            <p className="text-[11px] text-muted-foreground">
              Deals created from call dispositions or the Kanban board appear here with rotting risk alerts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {deals.slice(0, 5).map((deal) => {
              const targetHref = deal.customerId
                ? `/leads/active/${encodeLeadId(deal.customerId)}`
                : "/deals";
              return (
                <Link
                  key={deal.id}
                  href={targetHref}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 group hover:bg-muted/30 px-1.5 -mx-1.5 rounded-md transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full shrink-0",
                          deal.rotting ? "bg-destructive" : "bg-primary"
                        )}
                      />
                      <span className="text-xs font-semibold text-foreground group-hover:text-primary truncate">
                        {deal.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate pl-4">
                      {deal.customerName || "Customer"} · {deal.stageLabel}
                      {deal.ownerName ? ` · ${deal.ownerName}` : ""}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <div className="text-xs font-mono font-semibold text-foreground tabular-nums">
                      {formatINRCompact(deal.dealValue)}
                    </div>
                    <div
                      className={cn(
                        "text-[11px] font-mono tabular-nums inline-flex items-center justify-end gap-1",
                        deal.rotting ? "text-destructive font-semibold" : "text-muted-foreground"
                      )}
                    >
                      <CalendarClock className="h-3 w-3" />
                      {formatCloseLabel(deal)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link
          href="/forecasting"
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          Revenue Forecast
        </Link>
        <Link
          href="/deals"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Open Deal Board
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
