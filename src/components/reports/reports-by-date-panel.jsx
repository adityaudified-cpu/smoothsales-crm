"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownUp, CalendarRange, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ReportPanel, ReportTooltip } from "./reports-breakdown-charts";
import { downloadRowsAsCsv, fmtN } from "./reports-formatters";

const SERIES_DEFS = [
  { key: "total", label: "Total", color: "hsl(var(--chart-1))" },
  { key: "newCount", label: "New", color: "hsl(var(--chart-3))" },
  { key: "wonCount", label: "Won", color: "hsl(var(--success))" },
  { key: "lostCount", label: "Lost", color: "hsl(var(--destructive))" },
  { key: "calls", label: "Calls", color: "hsl(var(--chart-5))" },
];

const GRANULARITIES = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

export function ReportsByDatePanel({
  byDate = [],
  granularity = "day",
  onChangeGranularity,
  currency = "INR",
}) {
  const [visibleSeries, setVisibleSeries] = useState(["total", "newCount", "wonCount", "lostCount"]);
  const [newestFirst, setNewestFirst] = useState(true);

  const toggleSeries = (key) => {
    setVisibleSeries((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const tableRows = useMemo(
    () => (newestFirst ? [...byDate].reverse() : byDate),
    [byDate, newestFirst]
  );

  const totals = useMemo(() => {
    return byDate.reduce(
      (acc, d) => ({
        total: acc.total + (d.total || 0),
        newCount: acc.newCount + (d.newCount || 0),
        openCount: acc.openCount + (d.openCount || 0),
        wonCount: acc.wonCount + (d.wonCount || 0),
        lostCount: acc.lostCount + (d.lostCount || 0),
        calls: acc.calls + (d.calls || 0),
        waSent: acc.waSent + (d.waSent || 0),
      }),
      { total: 0, newCount: 0, openCount: 0, wonCount: 0, lostCount: 0, calls: 0, waSent: 0 }
    );
  }, [byDate]);

  const totalWinPct = totals.total > 0 ? Math.round((totals.wonCount * 100) / totals.total) : 0;

  const exportCsv = () => {
    downloadRowsAsCsv(
      "report_by_date",
      ["Date", "Total", "New", "Open", "Won", "Lost", "Win %", "Calls", "WA Sent"],
      tableRows.map((r) => [
        r.label,
        r.total,
        r.newCount,
        r.openCount,
        r.wonCount,
        r.lostCount,
        `${r.winRatePct}%`,
        r.calls,
        r.waSent,
      ])
    );
  };

  return (
    <ReportPanel
      icon={CalendarRange}
      title="By Date"
      subtitle={`${byDate.length} ${granularity} buckets · Synchronized chart & ledger`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Date grouping granularity"
            className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px]"
          >
            {GRANULARITIES.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onChangeGranularity?.(g.id)}
                className={cn(
                  "px-2 py-0.5 rounded-md font-medium transition-colors",
                  granularity === g.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {g.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={byDate.length === 0}
            className="h-7 px-2.5 text-xs gap-1"
          >
            <Download className="h-3 w-3" />
            CSV
          </Button>
        </div>
      }
    >
      {byDate.length === 0 ? (
        <p className="py-12 text-center text-xs text-muted-foreground">No time-series data for this date window.</p>
      ) : (
        <div className="space-y-4">
          {/* Interactive Series Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {SERIES_DEFS.map((s) => {
                const active = visibleSeries.includes(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSeries(s.key)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                      active
                        ? "border-border bg-secondary/80 text-foreground"
                        : "border-transparent bg-muted/40 text-muted-foreground opacity-60 hover:opacity-100"
                    )}
                  >
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setNewestFirst((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowDownUp className="h-3 w-3" />
              {newestFirst ? "Table: Newest first" : "Table: Oldest first"}
            </button>
          </div>

          {/* Time-Series Chart */}
          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={byDate} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  {SERIES_DEFS.map((s) => (
                    <linearGradient key={s.key} id={`rep-grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={s.color} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={28}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, (max) => Math.max(4, Math.ceil((max || 0) * 1.15))]}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                />
                <Tooltip content={<ReportTooltip currency={currency} />} />
                {SERIES_DEFS.filter((s) => visibleSeries.includes(s.key)).map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    fill={`url(#rep-grad-${s.key})`}
                    dot={byDate.length <= 20 ? { r: 2.5 } : false}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Synchronized Scrollable Breakdown Table with Sticky Header & Totals Row */}
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full min-w-[680px] border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-sm border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 text-left font-semibold">Date</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Total</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">New</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Open</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Won</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Lost</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Win %</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold">Calls</th>
                    <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">WA Sent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {tableRows.map((row) => (
                    <tr key={row.key} className="hover:bg-muted/35 transition-colors">
                      <td className="px-3.5 py-2 font-medium text-foreground whitespace-nowrap">{row.label}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-foreground">{fmtN(row.total)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">{fmtN(row.newCount)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtN(row.openCount)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-success">{fmtN(row.wonCount)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-destructive">{fmtN(row.lostCount)}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">{row.winRatePct}%</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">{fmtN(row.calls)}</td>
                      <td className="px-3.5 py-2 text-right font-mono tabular-nums text-muted-foreground">{fmtN(row.waSent)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-secondary/95 backdrop-blur-sm border-t border-border font-semibold text-foreground">
                  <tr>
                    <td className="px-3.5 py-2.5 text-left">Period Total</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.total)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.newCount)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.openCount)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-success">{fmtN(totals.wonCount)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-destructive">{fmtN(totals.lostCount)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{totalWinPct}%</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.calls)}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.waSent)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </ReportPanel>
  );
}
