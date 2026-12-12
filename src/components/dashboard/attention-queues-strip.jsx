"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  Flame,
  Hourglass,
  MapPin,
  PhoneMissed,
  Sparkles,
  UserPlus,
  Zap,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const QUEUE_ITEMS = [
  {
    id: "untouched",
    key: "untouched",
    label: "Untouched New",
    hint: "Awaiting 1st call",
    icon: Sparkles,
    tone: "primary",
  },
  {
    id: "overdue",
    key: "overdue",
    label: "Overdue SLA",
    hint: "Follow-up passed",
    icon: AlertCircle,
    tone: "destructive",
  },
  {
    id: "due_today",
    key: "dueToday",
    label: "Due Today",
    hint: "Scheduled callbacks",
    icon: CalendarCheck,
    tone: "warning",
  },
  {
    id: "not_connected",
    key: "notConnected",
    label: "Not Connected",
    hint: "Dialed, awaiting pick-up",
    icon: PhoneMissed,
    tone: "info",
  },
  {
    id: "neglected",
    key: "neglected7d",
    label: "Neglected 7d+",
    hint: "No touch in 7 days",
    icon: Hourglass,
    tone: "neutral",
  },
  {
    id: "high_intent",
    key: "highIntent",
    label: "High Intent",
    hint: "Priority 4★+ open",
    icon: Flame,
    tone: "success",
  },
];

const TONE_MAP = {
  primary: "bg-primary/10 text-primary",
  destructive: "bg-destructive/10 text-destructive",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  neutral: "bg-muted text-muted-foreground",
};

export function AttentionQueuesStrip({ queues, kpis, loading }) {
  const avgSlaMin = Number(kpis?.avgFirstTouchMinutes ?? 0);
  const slaUnder5m = Number(kpis?.slaUnder5mCount ?? 0);
  const slaEligible = Number(kpis?.slaEligibleCount ?? 0);
  const slaRate = slaEligible > 0 ? Math.round((slaUnder5m * 100) / slaEligible) : null;
  const unassigned = Number(kpis?.unassignedLeads ?? 0);
  const visitsScheduled = Number(kpis?.siteVisitsScheduledCount ?? 0);
  const visitsDone = Number(kpis?.siteVisitsDoneCount ?? 0);

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Telecalling Attention Queues
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any segment to launch its filtered execution list
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-medium text-foreground">
            <Zap className="h-3 w-3 text-primary" />
            <span>Speed-to-Lead:</span>
            <strong className="font-mono tabular-nums">
              {slaEligible > 0 ? `${avgSlaMin}m avg` : "—"}
            </strong>
            {slaRate !== null ? (
              <span className="text-muted-foreground tabular-nums">({slaRate}% &lt;5m)</span>
            ) : null}
          </div>
        </div>

        {/* Hairline grid without nested bordered card clutter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {QUEUE_ITEMS.map((item) => {
            const Icon = item.icon;
            const count = Number(queues?.[item.key] ?? 0);
            const isHot = count > 0;
            const activeTone =
              item.id === "overdue" && count === 0
                ? "neutral"
                : isHot
                ? item.tone
                : "neutral";

            return (
              <Link
                key={item.id}
                href={`/leads/active?queue=${item.id}`}
                className={cn(
                  "group flex items-center justify-between gap-2.5 rounded-lg bg-secondary/45 px-3 py-2.5 transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "h-7 w-7 rounded-md flex items-center justify-center shrink-0",
                      TONE_MAP[activeTone]
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {item.hint}
                    </div>
                  </div>
                </div>

                <span className="text-lg font-bold font-mono tabular-nums text-foreground shrink-0">
                  {loading ? "—" : count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="pt-3 mt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground tabular-nums">
          <Link
            href="/leads/distributions"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5 text-warning" />
            <span>
              Unassigned:{" "}
              <strong className={cn("font-mono", unassigned > 0 ? "text-warning" : "text-foreground")}>
                {unassigned}
              </strong>
            </span>
          </Link>

          <Link
            href="/activities?bucket=today"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
          >
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <span>
              Site Visits:{" "}
              <strong className="font-mono text-foreground">{visitsScheduled}</strong> sched ·{" "}
              <strong className="font-mono text-success">{visitsDone}</strong> done
            </span>
          </Link>
        </div>

        <Link
          href="/leads/active"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          All Active Leads
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
