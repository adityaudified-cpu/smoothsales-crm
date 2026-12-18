"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Sparkles,
  Timer,
  Users,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtCurrency, fmtDur, fmtN } from "./reports-formatters";

const TONE_MAP = {
  primary: "bg-primary/10 text-primary",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  destructive: "bg-destructive/10 text-destructive",
  warning: "bg-warning/10 text-warning",
  muted: "bg-muted text-muted-foreground",
};

function MetricTile({ icon: Icon, label, value, sub, badge, tone = "primary", valueTone = "text-foreground" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/30 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </span>
        <span className={cn("h-7 w-7 rounded-lg flex items-center justify-center shrink-0", TONE_MAP[tone] || TONE_MAP.primary)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2 min-w-0">
        <span className={cn("text-2xl font-bold tracking-tight tabular-nums truncate", valueTone)}>
          {value}
        </span>
        {badge ? (
          <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-secondary text-foreground/80 tabular-nums shrink-0">
            {badge}
          </span>
        ) : null}
      </div>

      {sub ? (
        <div className="text-[11px] text-muted-foreground tabular-nums truncate">{sub}</div>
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

  const deltaLabel =
    kpis.leadDeltaPct != null
      ? `${kpis.leadDeltaPct > 0 ? "+" : ""}${kpis.leadDeltaPct}% vs prior`
      : `${fmtN(kpis.qualifiedLeads || 0)} qualified+`;

  const newShare = totalLeads > 0 ? Math.round((newLeads * 100) / totalLeads) : 0;
  const inShare = totalCalls > 0 ? Math.round((incomingCalls * 100) / totalCalls) : 0;
  const outShare = totalCalls > 0 ? Math.round((outgoingCalls * 100) / totalCalls) : 0;

  return (
    <div className="space-y-3" aria-label="Key performance metrics">
      {/* Row 1: Lead & Revenue Summary (4 balanced cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricTile
          icon={Users}
          label="Total Leads"
          value={fmtN(totalLeads)}
          badge={deltaLabel}
          sub={`Pipeline ${fmtCurrency(kpis.totalPipelineValue, currency)} · ${fmtN(openLeads)} open`}
          tone="primary"
          valueTone="text-primary"
        />
        <MetricTile
          icon={Sparkles}
          label="New Leads"
          value={fmtN(newLeads)}
          badge={`${newShare}%`}
          sub={`${fmtN(kpis.qualifiedLeads || 0)} qualified+ (${kpis.qualifiedRatePct || 0}%)`}
          tone="info"
        />
        <MetricTile
          icon={CheckCircle2}
          label="Won / Booked"
          value={fmtN(wonLeads)}
          badge={`${kpis.winRatePct || 0}% win`}
          sub={`Won value ${fmtCurrency(kpis.wonDealValue, currency)}`}
          tone="success"
          valueTone="text-success"
        />
        <MetricTile
          icon={XCircle}
          label="Lost & Disqualified"
          value={fmtN(lostLeads)}
          badge={`${kpis.lossRatePct || 0}% loss`}
          sub={`${fmtN(junkLeads)} disqualified / junk`}
          tone="destructive"
          valueTone="text-destructive"
        />
      </div>

      {/* Row 2: Calling & Engagement Summary (6 balanced cards — zero orphan cells) */}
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
          valueTone={missedCalls > 0 ? "text-destructive" : "text-foreground"}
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
