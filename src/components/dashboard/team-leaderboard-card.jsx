"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, UsersRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { formatDurationCompact, formatINRCompact } from "@/lib/dashboard-formatters";
import { cn } from "@/lib/utils";

const STATUS_META = {
  ONLINE: { label: "Online", dot: "bg-success", text: "text-success" },
  ON_CALL: { label: "On Call", dot: "bg-primary", text: "text-primary" },
  BUSY: { label: "Busy", dot: "bg-warning", text: "text-warning" },
  BREAK: { label: "Break", dot: "bg-warning", text: "text-warning" },
  OFFLINE: { label: "Offline", dot: "bg-muted-foreground/40", text: "text-muted-foreground" },
};

export function TeamLeaderboardCard({ leaderboard = [], kpis = null, loading = false }) {
  const onCallCount = leaderboard.filter((r) => r.status === "ON_CALL").length;
  const breakCount = leaderboard.filter((r) => r.status === "BREAK" || r.status === "BUSY").length;

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Team Presence &amp; Telecaller Scorecard
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {kpis?.agentsOnline ?? 0} of {kpis?.totalAgents ?? leaderboard.length} active online
              {onCallCount > 0 ? ` · ${onCallCount} on call` : ""}
              {breakCount > 0 ? ` · ${breakCount} break` : ""}
            </p>
          </div>
          <Link
            href="/leads/distributions"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Workload &amp; Routing
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading && leaderboard.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-10 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-2">
            <UsersRound className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-foreground">No team members in scope</p>
            <p className="text-[11px] text-muted-foreground">
              Invite telecallers or managers to track live floor presence and call outcomes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                  <th className="py-2 pr-3 whitespace-nowrap">Rep &amp; Status</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Open</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Calls</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Connect</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Talk Time</th>
                  <th className="py-2 px-2 text-right whitespace-nowrap">Work %</th>
                  <th className="py-2 pl-2 text-right whitespace-nowrap">Won Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {leaderboard.slice(0, 6).map((rep, idx) => {
                  const statusMeta = STATUS_META[rep.status] || STATUS_META.OFFLINE;
                  const workRate = Number(rep.workRate ?? 0);
                  return (
                    <tr key={rep.userId} className="hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[11px] font-mono text-muted-foreground w-4 shrink-0 tabular-nums">
                            {idx + 1}.
                          </span>
                          <div className="relative shrink-0">
                            <Avatar className="h-7 w-7 border border-border">
                              <AvatarFallback className="text-[10px] font-semibold bg-accent text-accent-foreground">
                                {rep.initials || "U"}
                              </AvatarFallback>
                            </Avatar>
                            <span
                              className={cn(
                                "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card",
                                statusMeta.dot
                              )}
                            />
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/leads/active?owner=${encodeURIComponent(rep.name)}`}
                              className="font-semibold text-foreground hover:text-primary hover:underline truncate block"
                            >
                              {rep.name}
                            </Link>
                            <span className={cn("text-[11px] font-medium", statusMeta.text)}>
                              {statusMeta.label}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-foreground">
                        {rep.activeLeads}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-foreground">
                        {rep.callsInRange}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        <span
                          className={cn(
                            "font-semibold",
                            rep.connectRate >= 50
                              ? "text-success"
                              : rep.connectRate >= 25
                              ? "text-warning"
                              : "text-muted-foreground"
                          )}
                        >
                          {rep.connectRate}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                        {formatDurationCompact(rep.totalTalkSeconds)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-foreground">
                        {workRate}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums font-semibold text-foreground whitespace-nowrap">
                        {formatINRCompact(rep.wonValueInRange, { zeroLabel: "—" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link href="/settings/access" className="text-muted-foreground hover:text-foreground transition-colors">
          Manage Team Members
        </Link>
        <Link
          href="/reports/caller-scorecard"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Detailed Scorecard
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
