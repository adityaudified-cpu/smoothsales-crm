"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Globe, MessageCircle, PhoneCall } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatDurationCompact, formatINRCompact } from "@/lib/dashboard-formatters";
import { cn } from "@/lib/utils";

export function CallOutcomesCard({
  callAnalytics = null,
  sources = [],
  loading = false,
}) {
  const [tab, setTab] = useState("outcomes");

  const totalCalls = Number(callAnalytics?.totalCalls ?? 0);
  const connected = Number(callAnalytics?.connectedCalls ?? 0);
  const notConnected = Number(
    callAnalytics?.notConnectedCalls ?? Math.max(0, totalCalls - connected)
  );
  const connectRate = Number(callAnalytics?.connectRate ?? 0);
  const inboundCalls = Number(callAnalytics?.inboundCalls ?? 0);
  const outboundCalls = Number(callAnalytics?.outboundCalls ?? 0);
  const avgTalkSeconds = Number(callAnalytics?.avgTalkSeconds ?? 0);
  const waSent = Number(callAnalytics?.waSent ?? 0);
  const waReplied = Number(callAnalytics?.waReplied ?? 0);
  const waReplyRate = Number(callAnalytics?.waReplyRate ?? 0);
  const dispositions = Array.isArray(callAnalytics?.dispositions)
    ? callAnalytics.dispositions
    : [];

  const totalSourceCount = Math.max(
    1,
    sources.reduce((sum, s) => sum + Number(s.count || 0), 0)
  );
  const maxSourceCount = Math.max(1, ...sources.map((s) => Number(s.count || 0)));

  return (
    <Card className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              {tab === "outcomes"
                ? "Call Outcomes & WhatsApp Pulse"
                : "Lead Source Attribution"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {tab === "outcomes"
                ? `${totalCalls} calls (${connectRate}% connected) · Avg ${formatDurationCompact(avgTalkSeconds)}`
                : "Channel share, qualification rate, and pipeline value"}
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("outcomes")}
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors",
                tab === "outcomes"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PhoneCall className="h-3 w-3" />
              Call Mix
            </button>
            <button
              type="button"
              onClick={() => setTab("sources")}
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors",
                tab === "sources"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Globe className="h-3 w-3" />
              Sources
            </button>
          </div>
        </div>

        {loading && !callAnalytics && sources.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-8 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : tab === "outcomes" ? (
          totalCalls === 0 && waSent === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
              <PhoneCall className="h-5 w-5 text-muted-foreground mx-auto" />
              <p className="text-xs font-semibold text-foreground">
                No call or WhatsApp telemetry in selected window
              </p>
              <p className="text-[11px] text-muted-foreground">
                Log call outcomes or send WhatsApp templates from any lead to measure connect quality.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Connected vs Not-Connected + WhatsApp Summary Metrics */}
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-secondary/50 p-2.5 text-xs">
                <div>
                  <div className="text-[11px] text-muted-foreground">Connected</div>
                  <div className="font-mono font-bold text-success tabular-nums mt-0.5">
                    {connected}{" "}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      ({connectRate}%)
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">Unanswered</div>
                  <div className="font-mono font-bold text-foreground tabular-nums mt-0.5">
                    {notConnected}{" "}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      ({inboundCalls} in / {outboundCalls} out)
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <MessageCircle className="h-3 w-3 text-info" />
                    WA Replies
                  </div>
                  <div className="font-mono font-bold text-info tabular-nums mt-0.5">
                    {waReplied}/{waSent}{" "}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      ({waReplyRate}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Disposition Breakdown Bars */}
              {dispositions.length > 0 ? (
                <div className="space-y-2.5">
                  {dispositions.slice(0, 6).map((item) => {
                    const pct = Math.max(4, Number(item.percentage || 0));
                    return (
                      <div key={item.outcome} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-foreground truncate flex items-center gap-1.5">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full shrink-0",
                                item.connected ? "bg-success" : "bg-warning"
                              )}
                            />
                            {item.label}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums shrink-0 text-muted-foreground">
                            <strong className="text-foreground">{item.count}</strong> (
                            {item.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-300",
                              item.connected ? "bg-success" : "bg-primary/70"
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {connected} connected calls averaging {formatDurationCompact(avgTalkSeconds)} talk time.
                </p>
              )}
            </div>
          )
        ) : sources.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
            <p className="text-xs font-semibold text-foreground">No leads ingested in this timeframe</p>
            <p className="text-[11px] text-muted-foreground">
              Connect Meta Ads, Google Ads, Website Forms, or import CSV leads to measure source ROI.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sources.map((src) => {
              const count = Number(src.count || 0);
              const sharePct = Math.round((count * 100) / totalSourceCount);
              const barPct = Math.max(6, Math.round((count * 100) / maxSourceCount));
              const valueText = formatINRCompact(src.dealValue, { zeroLabel: "" });

              return (
                <div key={src.source} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground truncate">{src.label}</span>
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                      <span className="font-semibold text-foreground">{count}</span>
                      <span className="text-muted-foreground">({sharePct}%)</span>
                      <span className="text-success font-medium">{src.conversionRate}% qual</span>
                      {valueText ? (
                        <span className="hidden sm:inline text-muted-foreground">
                          · {valueText}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link
          href={tab === "outcomes" ? "/leads/worked" : "/integrations"}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          {tab === "outcomes" ? "Open Call Ledger" : "Manage Lead Integrations"}
        </Link>
        <Link
          href={tab === "outcomes" ? "/reports/caller-scorecard" : "/reports"}
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {tab === "outcomes" ? "Caller Scorecard" : "Full Reports"}
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
