"use client";

import React from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  IndianRupee,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtCurrency, fmtDur, fmtN } from "./reports-formatters";

const TONE_MAP = {
  primary: "bg-primary/10 text-primary",
  info: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  destructive: "bg-red-500/10 text-red-600 dark:text-red-400",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  revenue: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  muted: "bg-muted text-muted-foreground",
};

function DeltaBadge({ pct }) {
  if (pct == null) return null;
  const positive = pct >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums",
        positive
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-red-500/10 text-red-600 dark:text-red-400"
      )}
    >
      {positive ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
      {Math.abs(pct)}%
    </span>
  );
}

function MetricTile({ icon: Icon, label, value, sub, badge, delta, tone = "primary", valueTone = "text-foreground", highlight = false, progress = null }) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-4 transition-all hover:shadow-md hover:-translate-y-px flex flex-col justify-between gap-2.5 min-w-0 group",
        highlight ? "border-primary/40 ring-1 ring-primary/15 shadow-sm" : "border-border"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </span>
        <span className={cn("h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-110", TONE_MAP[tone] || TONE_MAP.primary)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="flex items-end justify-between gap-2 min-w-0">
        <span className={cn("text-2xl font-bold tracking-tight tabular-nums truncate leading-none", valueTone)}>
          {value}
        </span>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {delta != null && <DeltaBadge pct={delta} />}
          {badge && !delta && (
            <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-secondary text-foreground/80 tabular-nums">
              {badge}
            </span>
          )}
        </div>
      </div>

      {progress != null && (
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              tone === "success" ? "bg-emerald-500" : tone === "destructive" ? "bg-red-500" : "bg-primary"
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}

      {sub ? (
        <div className="text-[11px] text-muted-foreground tabular-nums truncate leading-relaxed">{sub}</div>
      ) : null}
    </div>
  );
}

export function ReportsKpiStrip({ kpis = {}, currency = "INR" }) {
  const totalLeads = Number(kpis.totalLeads || 0);
  const newLeads = Number(kpis.newLeads || 0);
  const openLeads = Number(kpis.openLeads || 0);
  const wonLeads = Number(kpis.wonLeads || 0);
  const lostLeads = Number(kpis.lostLeads || 0);
  const junkLeads = Number(kpis.junkLeads || 0);

  const totalCalls = Number(kpis.totalCalls || 0);
  const incomingCalls = Number(kpis.incomingCalls || 0);
  const outgoingCalls = Number(kpis.outgoingCalls || 0);
  const missedCalls = Number(kpis.missedCalls || 0);

  const newShare = totalLeads > 0 ? Math.round((newLeads * 100) / totalLeads) : 0;
  const inShare = totalCalls > 0 ? Math.round((incomingCalls * 100) / totalCalls) : 0;
  const outShare = totalCalls > 0 ? Math.round((outgoingCalls * 100) / totalCalls) : 0;

  return (
    <div className="space-y-3" aria-label="Key performance metrics">
      {/* Section label */}
      <div className="flex items-center gap-2">
        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Lead & Revenue KPIs</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Row 1: Lead & Revenue (5 balanced cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <MetricTile
          icon={Users}
          label="Total Leads"
          value={fmtN(totalLeads)}
          delta={kpis.leadDeltaPct ?? null}
          sub={`${fmtN(openLeads)} open · ${fmtN(kpis.qualifiedLeads || 0)} qualified+`}
          tone="primary"
          valueTone="text-primary"
          highlight
        />
        <MetricTile
          icon={Sparkles}
          label="New Leads"
          value={fmtN(newLeads)}
          badge={`${newShare}% of total`}
          sub={`${kpis.qualifiedRatePct || 0}% qualification rate`}
          tone="info"
        />
        <MetricTile
          icon={CheckCircle2}
          label="Won / Booked"
          value={fmtN(wonLeads)}
          badge={`${kpis.winRatePct || 0}% win rate`}
          sub={`Won value ${fmtCurrency(kpis.wonDealValue, currency)}`}
          tone="success"
          valueTone="text-emerald-600 dark:text-emerald-400"
          progress={kpis.winRatePct || 0}
        />
        <MetricTile
          icon={XCircle}
          label="Lost & Junk"
          value={fmtN(lostLeads)}
          badge={`${kpis.lossRatePct || 0}% loss`}
          sub={`${fmtN(junkLeads)} disqualified / junk`}
          tone="destructive"
          valueTone={lostLeads > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"}
          progress={kpis.lossRatePct || 0}
        />
        <MetricTile
          icon={IndianRupee}
          label="Pipeline Value"
          value={fmtCurrency(kpis.totalPipelineValue, currency)}
          sub={`Won ${fmtCurrency(kpis.wonDealValue, currency)} · Avg ${fmtCurrency(kpis.avgDealValue, currency)}`}
          tone="revenue"
          valueTone="text-violet-600 dark:text-violet-400"
        />
      </div>

      {/* Section label */}
      <div className="flex items-center gap-2 pt-1">
        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Calling & Outreach KPIs</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Row 2: Calling & Engagement (6 balanced cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <MetricTile
          icon={Phone}
          label="Total Calls"
          value={fmtN(totalCalls)}
          badge={`${kpis.connectRatePct || 0}% conn`}
          sub={`${fmtN(kpis.connectedCalls || 0)} connected`}
          tone="primary"
        />
        <MetricTile
          icon={PhoneIncoming}
          label="Incoming"
          value={fmtN(incomingCalls)}
          badge={`${inShare}%`}
          sub="Inbound calls"
          tone="info"
        />
        <MetricTile
          icon={PhoneOutgoing}
          label="Outgoing"
          value={fmtN(outgoingCalls)}
          badge={`${outShare}%`}
          sub={kpis.campaignCalls ? `${fmtN(kpis.campaignCalls)} campaign` : "Manual & dialer"}
          tone="primary"
        />
        <MetricTile
          icon={PhoneMissed}
          label="Missed / RNR"
          value={fmtN(missedCalls)}
          badge={`${kpis.missRatePct || 0}%`}
          sub="Unanswered or busy"
          tone="destructive"
          valueTone={missedCalls > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"}
          progress={kpis.missRatePct || 0}
        />
        <MetricTile
          icon={Clock}
          label="Talk Time"
          value={fmtDur(kpis.totalTalkSeconds)}
          sub={`${fmtN(kpis.waSent || 0)} WA sent`}
          tone="warning"
        />
        <MetricTile
          icon={Timer}
          label="Avg Call"
          value={fmtDur(kpis.avgCallSeconds)}
          sub={`${fmtN(kpis.waReplied || 0)} WA replies`}
          tone="success"
        />
      </div>
    </div>
  );
}
