"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { BarChart3, Percent, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const RANGE_DESCRIPTIONS = {
  today: "Intraday velocity across 3-hour intervals today",
  "7d": "Daily lead ingestion, touches, and qualification over the last 7 days",
  "30d": "Daily pipeline intake and outreach over the last 30 days",
  "90d": "Weekly roll-up across the last 90 days",
};

function CustomVelocityTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 shadow-overlay text-xs space-y-1">
      <div className="font-semibold text-foreground border-b border-border/60 pb-1">
        {label}
      </div>
      {payload.map((entry) => (
        <div
          key={entry.dataKey}
          className="flex items-center justify-between gap-4 tabular-nums"
        >
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-foreground">
            {entry.dataKey === "conversionRate" ? `${entry.value}%` : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

const MODES = [
  { id: "leads", label: "Leads", icon: TrendingUp },
  { id: "outreach", label: "Calls & WA", icon: BarChart3 },
  { id: "conversion", label: "Conversion", icon: Percent },
];

export function ChartPanel({ series = [], range = "7d", loading = false }) {
  const [mode, setMode] = useState("leads");

  const uid = useId();
  const gradLeads = `${uid}-leads`;
  const gradQualified = `${uid}-qualified`;
  const gradConv = `${uid}-conv`;

  const hasData = useMemo(
    () =>
      Array.isArray(series) &&
      series.some(
        (p) =>
          p.leads > 0 ||
          p.worked > 0 ||
          p.qualified > 0 ||
          p.calls > 0 ||
          p.connectedCalls > 0 ||
          p.waSent > 0
      ),
    [series]
  );

  // Compute conversion rate per data point
  const enrichedSeries = useMemo(
    () =>
      series.map((p) => ({
        ...p,
        conversionRate:
          p.leads > 0 ? Math.round(((p.qualified || 0) * 100) / p.leads) : 0,
      })),
    [series]
  );

  const avgConversion = useMemo(() => {
    if (!enrichedSeries.length) return 0;
    const total = enrichedSeries.reduce((s, p) => s + p.conversionRate, 0);
    return Math.round(total / enrichedSeries.length);
  }, [enrichedSeries]);

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-4 border-b border-border">
        <div>
          <h2 className="text-sm font-semibold text-foreground tracking-tight">
            {mode === "leads"
              ? "Lead Intake & Qualification Velocity"
              : mode === "outreach"
              ? "Omnichannel Outreach & Connect Activity"
              : "Lead-to-Qualified Conversion Rate Trend"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {RANGE_DESCRIPTIONS[range] || RANGE_DESCRIPTIONS["7d"]}
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors",
                mode === id
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs mb-3">
        {mode === "leads" ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
              New Leads
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-info" />
              Worked
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-success" />
              Qualified+
            </span>
          </>
        ) : mode === "outreach" ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
              Total Calls
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-success" />
              Connected
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-info" />
              WhatsApp Sent
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
              New Leads
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="h-2.5 w-2.5 rounded-sm bg-success" />
              Conversion %
            </span>
            {avgConversion > 0 && (
              <span className="ml-auto text-[11px] font-mono font-semibold text-success tabular-nums">
                Avg {avgConversion}%
              </span>
            )}
          </>
        )}
      </div>

      {loading && series.length === 0 ? (
        <div className="h-64 w-full rounded-lg bg-muted/40 animate-pulse" />
      ) : !hasData ? (
        <div className="h-64 w-full rounded-lg border border-dashed border-border bg-background/50 flex flex-col items-center justify-center text-center px-4 gap-2">
          <p className="text-xs font-medium text-foreground">
            No {mode === "leads" ? "lead intake" : mode === "outreach" ? "call or WhatsApp" : "conversion"} activity recorded in this period
          </p>
          <p className="text-[11px] text-muted-foreground max-w-sm">
            Try switching to a wider timeframe or start working leads from your active queue.
          </p>
          <Button size="sm" variant="outline" asChild className="h-7 text-xs mt-1">
            <Link href="/leads/active">Open Active Leads</Link>
          </Button>
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {mode === "leads" ? (
              <AreaChart data={enrichedSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradLeads} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id={gradQualified} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-4))" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="hsl(var(--chart-4))" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<CustomVelocityTooltip />} />
                <Area type="monotone" dataKey="leads" name="New Leads" stroke="hsl(var(--chart-1))" strokeWidth={2} fill={`url(#${gradLeads})`} />
                <Area type="monotone" dataKey="worked" name="Worked" stroke="hsl(var(--chart-3))" strokeWidth={2} fillOpacity={0} />
                <Area type="monotone" dataKey="qualified" name="Qualified+" stroke="hsl(var(--chart-4))" strokeWidth={2} fill={`url(#${gradQualified})`} />
              </AreaChart>
            ) : mode === "outreach" ? (
              <BarChart data={enrichedSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<CustomVelocityTooltip />} />
                <Bar dataKey="calls" name="Total Calls" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="connectedCalls" name="Connected" fill="hsl(var(--chart-4))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="waSent" name="WhatsApp Sent" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <ComposedChart data={enrichedSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradConv} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
                <Tooltip content={<CustomVelocityTooltip />} />
                {avgConversion > 0 && (
                  <ReferenceLine yAxisId="right" y={avgConversion} stroke="hsl(var(--success))" strokeDasharray="4 4" strokeWidth={1.5} />
                )}
                <Bar yAxisId="left" dataKey="leads" name="New Leads" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} fillOpacity={0.7} />
                <Line yAxisId="right" type="monotone" dataKey="conversionRate" name="Conversion %" stroke="hsl(var(--chart-4))" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--chart-4))" }} activeDot={{ r: 5 }} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
