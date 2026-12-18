"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Target, TrendingUp } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "calls", label: "Calls" },
  { id: "leads", label: "Leads" },
];

// Default daily targets — backend can override via leaderboard.dailyCallTarget etc.
const DEFAULT_CALL_TARGET = 30;
const DEFAULT_LEAD_TARGET = 10;

export function GoalTrackerCard({ leaderboard = [], loading = false }) {
  const [metric, setMetric] = useState("calls");

  const reps = useMemo(() => {
    if (!leaderboard?.length) return [];
    return leaderboard
      .map((rep) => {
        const actual =
          metric === "calls"
            ? Number(rep.callsInRange ?? 0)
            : Number(rep.workedInRange ?? rep.leadsWorked ?? 0);
        const target =
          metric === "calls"
            ? Number(rep.dailyCallTarget ?? DEFAULT_CALL_TARGET)
            : Number(rep.dailyLeadTarget ?? DEFAULT_LEAD_TARGET);
        const pct = target > 0 ? Math.min(100, Math.round((actual * 100) / target)) : 0;
        return { ...rep, actual, target, pct };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 6);
  }, [leaderboard, metric]);

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
        <div>
          <h2 className="text-sm font-semibold text-foreground tracking-tight">
            Daily Goal Tracker
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Target vs actual for each rep today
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

      {loading && !reps.length ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded-md bg-muted/40 animate-pulse" />
          ))}
        </div>
      ) : !reps.length ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-8">
          <Target className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-xs font-medium text-foreground">No team data yet</p>
          <p className="text-[11px] text-muted-foreground">
            Invite team members to track daily goals.
          </p>
        </div>
      ) : (
        <div className="space-y-3 flex-1">
          {reps.map((rep) => {
            const isHit = rep.pct >= 100;
            const isLow = rep.pct < 40;
            return (
              <div key={rep.userId} className="space-y-1">
                <div className="flex items-center gap-2">
                  <Avatar className="h-5 w-5 border border-border shrink-0">
                    <AvatarFallback className="text-[9px] font-semibold bg-accent text-accent-foreground">
                      {rep.initials || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs font-medium text-foreground flex-1 truncate">
                    {rep.name}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] font-mono font-semibold tabular-nums shrink-0",
                      isHit
                        ? "text-success"
                        : isLow
                        ? "text-destructive"
                        : "text-warning"
                    )}
                  >
                    {rep.actual}/{rep.target}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-mono tabular-nums shrink-0 w-8 text-right",
                      isHit
                        ? "text-success"
                        : isLow
                        ? "text-destructive"
                        : "text-muted-foreground"
                    )}
                  >
                    {rep.pct}%
                  </span>
                </div>
                <Progress
                  value={rep.pct}
                  className={cn(
                    "h-1.5",
                    isHit
                      ? "[&>div]:bg-success"
                      : isLow
                      ? "[&>div]:bg-destructive"
                      : "[&>div]:bg-warning"
                  )}
                />
              </div>
            );
          })}
        </div>
      )}

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <span className="text-muted-foreground inline-flex items-center gap-1">
          <TrendingUp className="h-3.5 w-3.5" />
          {reps.filter((r) => r.pct >= 100).length} of {reps.length} hit target
        </span>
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
