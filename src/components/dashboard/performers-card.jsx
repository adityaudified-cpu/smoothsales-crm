"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, TrendingDown, TrendingUp } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDurationCompact, formatINRCompact } from "@/lib/dashboard-formatters";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "calls", label: "Calls" },
  { id: "connect", label: "Connect %" },
  { id: "value", label: "Won Value" },
];

const RANK_STYLES = [
  "bg-amber-400/20 text-amber-600 border-amber-400/30",
  "bg-slate-300/20 text-slate-500 border-slate-300/30",
  "bg-orange-300/20 text-orange-600 border-orange-300/30",
];

function sortLeaderboard(leaderboard, metric) {
  const arr = [...leaderboard];
  if (metric === "calls") return arr.sort((a, b) => Number(b.callsInRange || 0) - Number(a.callsInRange || 0));
  if (metric === "connect") return arr.sort((a, b) => Number(b.connectRate || 0) - Number(a.connectRate || 0));
  if (metric === "value") return arr.sort((a, b) => Number(b.wonValueInRange || 0) - Number(a.wonValueInRange || 0));
  return arr;
}

function metricValue(rep, metric) {
  if (metric === "calls") return `${rep.callsInRange ?? 0} calls`;
  if (metric === "connect") return `${rep.connectRate ?? 0}%`;
  if (metric === "value") return formatINRCompact(rep.wonValueInRange, { zeroLabel: "₹0" });
  return "—";
}

function metricSub(rep, metric) {
  if (metric === "calls") return `${rep.connectRate ?? 0}% connect · ${formatDurationCompact(rep.totalTalkSeconds)}`;
  if (metric === "connect") return `${rep.callsInRange ?? 0} calls · ${formatDurationCompact(rep.totalTalkSeconds)} talk`;
  if (metric === "value") return `${rep.callsInRange ?? 0} calls · ${rep.connectRate ?? 0}% connect`;
  return "";
}

export function PerformersCard({ leaderboard = [], loading = false }) {
  const [metric, setMetric] = useState("calls");

  const sorted = useMemo(() => sortLeaderboard(leaderboard, metric), [leaderboard, metric]);

  const top3 = sorted.slice(0, 3);
  const bottom3 = sorted.length >= 6 ? sorted.slice(-3).reverse() : [];

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Top &amp; Bottom Performers
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Ranked by selected metric in current timeframe
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMetric(tab.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors",
                  metric === tab.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && leaderboard.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-10 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
            <Award className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-foreground">No team data yet</p>
            <p className="text-[11px] text-muted-foreground">
              Invite team members and start logging calls to see performance rankings.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top Performers */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <TrendingUp className="h-3.5 w-3.5 text-success" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-success">
                  Top Performers
                </span>
              </div>
              <div className="space-y-1.5">
                {top3.map((rep, idx) => (
                  <Link
                    key={rep.userId}
                    href={`/leads/active?owner=${encodeURIComponent(rep.name)}`}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-muted/40 transition-colors group"
                  >
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-5 w-5 p-0 flex items-center justify-center text-[10px] font-bold shrink-0 rounded-full",
                        RANK_STYLES[idx] || "bg-muted text-muted-foreground border-border"
                      )}
                    >
                      {idx + 1}
                    </Badge>
                    <Avatar className="h-6 w-6 border border-border shrink-0">
                      <AvatarFallback className="text-[9px] font-semibold bg-accent text-accent-foreground">
                        {rep.initials || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-foreground group-hover:text-primary truncate">
                        {rep.name}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {metricSub(rep, metric)}
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-success tabular-nums shrink-0">
                      {metricValue(rep, metric)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Bottom Performers */}
            {bottom3.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-2 pt-2 border-t border-border">
                  <TrendingDown className="h-3.5 w-3.5 text-warning" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-warning">
                    Needs Coaching
                  </span>
                </div>
                <div className="space-y-1.5">
                  {bottom3.map((rep, idx) => (
                    <Link
                      key={rep.userId}
                      href={`/leads/active?owner=${encodeURIComponent(rep.name)}`}
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-muted/40 transition-colors group"
                    >
                      <span className="h-5 w-5 flex items-center justify-center text-[10px] font-bold text-muted-foreground shrink-0">
                        {sorted.length - idx}
                      </span>
                      <Avatar className="h-6 w-6 border border-border shrink-0">
                        <AvatarFallback className="text-[9px] font-semibold bg-accent text-accent-foreground">
                          {rep.initials || "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-foreground group-hover:text-primary truncate">
                          {rep.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {metricSub(rep, metric)}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-warning tabular-nums shrink-0">
                        {metricValue(rep, metric)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link href="/teams" className="text-muted-foreground hover:text-foreground transition-colors">
          Manage Team
        </Link>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Full Scorecard
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
