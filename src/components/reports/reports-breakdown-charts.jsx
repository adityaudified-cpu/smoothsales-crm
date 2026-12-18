"use client";

import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Layers, Package, PhoneCall } from "lucide-react";
import { cn } from "@/lib/utils";
import { CHART_PALETTE, STAGE_COLORS, fmtCurrency, fmtN } from "./reports-formatters";

export function ReportPanel({ title, subtitle, icon: Icon, action, children, className }) {
  return (
    <section className={cn("rounded-xl border border-border bg-card flex flex-col min-w-0 shadow-sm", className)}>
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {Icon && <Icon className="h-4 w-4 text-primary shrink-0" />}
            <h2 className="text-sm font-semibold text-foreground tracking-tight truncate">{title}</h2>
          </div>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5 truncate">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
      </header>
      <div className="p-5 flex-1 min-w-0">{children}</div>
    </section>
  );
}

export function ReportTooltip({ active, payload, label, currency = "INR" }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-overlay space-y-1 min-w-[155px]">
      <div className="font-semibold text-foreground border-b border-border/60 pb-1">
        {row?.label || label}
      </div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 tabular-nums">
          <span className="text-muted-foreground">{p.name}</span>
          <span className="font-mono font-semibold text-foreground">
            {fmtN(p.value)}
            {p.dataKey === "connectRatePct" ? "%" : ""}
          </span>
        </div>
      ))}
      {typeof row?.percentage === "number" && (
        <div className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground tabular-nums pt-0.5 border-t border-border/40">
          <span>Share</span>
          <span className="font-mono">{row.percentage}%</span>
        </div>
      )}
      {typeof row?.wonCount === "number" && row.wonCount > 0 && (
        <div className="flex items-center justify-between gap-4 text-[11px] text-success tabular-nums">
          <span>Won</span>
          <span className="font-mono font-semibold">{fmtN(row.wonCount)}</span>
        </div>
      )}
      {typeof row?.dealValue === "number" && row.dealValue > 0 && (
        <div className="flex items-center justify-between gap-4 text-[11px] text-muted-foreground tabular-nums">
          <span>Value</span>
          <span className="font-mono">{fmtCurrency(row.dealValue, currency)}</span>
        </div>
      )}
    </div>
  );
}

function HorizontalBreakdownBars({ items = [], colorFn, onSelect, activeKeys = [], currency = "INR", emptyMsg }) {
  if (!items.length) {
    return <p className="py-12 text-center text-xs text-muted-foreground">{emptyMsg}</p>;
  }
  const top = items.slice(0, 10);
  const maxVal = Math.max(1, ...top.map((d) => Number(d.count || 0)));

  return (
    <div className="space-y-2.5">
      {top.map((item, idx) => {
        const val = Number(item.count || 0);
        const barPct = val > 0 ? Math.max(4, Math.round((val * 100) / maxVal)) : 0;
        const isSelected = activeKeys.includes(item.key);
        const color = colorFn ? colorFn(item, idx) : CHART_PALETTE[idx % CHART_PALETTE.length];
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect?.(item)}
            disabled={!onSelect}
            className={cn(
              "w-full text-left group rounded-lg px-2 py-1.5 transition-colors",
              onSelect && "hover:bg-muted/50 cursor-pointer",
              isSelected && "bg-accent/60 ring-1 ring-primary/40"
            )}
            title={
              item.dealValue > 0
                ? `${item.label}: ${fmtN(val)} (${item.percentage}%) · ${fmtCurrency(item.dealValue, currency)}`
                : `${item.label}: ${fmtN(val)} (${item.percentage}%)`
            }
          >
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-foreground truncate group-hover:text-primary transition-colors">
                {item.label}
              </span>
              <span className="font-mono tabular-nums shrink-0 text-foreground">
                <strong>{fmtN(val)}</strong>
                <span className="text-muted-foreground text-[11px] ml-1.5">({item.percentage}%)</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${barPct}%`, backgroundColor: color }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function ReportsBreakdownCharts({
  byStage = [],
  byStatus = [],
  bySource = [],
  byProduct = [],
  byDisposition = [],
  byPriority = [],
  selectedStages = [],
  selectedSources = [],
  selectedProducts = [],
  onToggleStage,
  onToggleSource,
  onToggleProduct,
  currency = "INR",
}) {
  const [statusView, setStatusView] = useState("stage"); // stage | disposition | status
  const [secondaryView, setSecondaryView] = useState("priority"); // priority | disposition

  const statusData =
    statusView === "stage" ? byStage : statusView === "disposition" ? byDisposition : byStatus;

  return (
    <div className="space-y-4">
      {/* Row 1: By Stage / Status & By Source */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportPanel
          icon={Layers}
          title={
            statusView === "stage"
              ? "Leads by Stage"
              : statusView === "disposition"
              ? "Calls by Disposition"
              : "Leads by Operational Status"
          }
          subtitle={
            statusView === "stage"
              ? "Click a bar to filter the report by stage"
              : statusView === "disposition"
              ? "Logged call outcomes & unanswered breakdown"
              : "Fresh vs shuffled ingestion status"
          }
          action={
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px]">
              {[
                { id: "stage", label: "Stage" },
                { id: "disposition", label: "Outcome" },
                { id: "status", label: "Status" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusView(t.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-md font-medium transition-colors",
                    statusView === t.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          }
        >
          {statusData.length === 0 ? (
            <p className="py-14 text-center text-xs text-muted-foreground">No records match the current filters.</p>
          ) : (
            <div className="h-[320px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 24, right: 12, left: -12, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval={0}
                    angle={statusData.length > 5 ? -20 : 0}
                    textAnchor={statusData.length > 5 ? "end" : "middle"}
                    height={statusData.length > 5 ? 48 : 28}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, (max) => Math.max(4, Math.ceil((max || 0) * 1.18))]}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  />
                  <Tooltip
                    content={<ReportTooltip currency={currency} />}
                    cursor={{ fill: "hsl(var(--accent) / 0.5)" }}
                  />
                  <Bar
                    dataKey="count"
                    name="Count"
                    maxBarSize={48}
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                    className={statusView === "stage" && onToggleStage ? "cursor-pointer" : undefined}
                    onClick={(entry) => {
                      if (statusView === "stage" && entry?.key) onToggleStage?.(entry.key);
                    }}
                  >
                    <LabelList
                      dataKey="count"
                      position="top"
                      formatter={(v) => fmtN(v)}
                      style={{ fontSize: 11, fontWeight: 600, fill: "hsl(var(--foreground))" }}
                    />
                    {statusData.map((entry, idx) => {
                      const fill =
                        statusView === "stage"
                          ? STAGE_COLORS[entry.key] || CHART_PALETTE[idx % CHART_PALETTE.length]
                          : CHART_PALETTE[idx % CHART_PALETTE.length];
                      const active = statusView === "stage" && selectedStages.includes(entry.key);
                      return (
                        <Cell
                          key={entry.key}
                          fill={fill}
                          fillOpacity={selectedStages.length && statusView === "stage" && !active ? 0.35 : 0.92}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ReportPanel>

        <ReportPanel
          icon={BarChart3}
          title="Leads by Source"
          subtitle="Sorted channel volume & share — click a source to filter"
        >
          <HorizontalBreakdownBars
            items={bySource}
            activeKeys={selectedSources}
            onSelect={onToggleSource ? (item) => onToggleSource(item.key) : undefined}
            currency={currency}
            emptyMsg="No lead sources match the current filters."
          />
        </ReportPanel>
      </div>

      {/* Row 2: By Product / Property & Priority / Disposition Mix (no empty half-row!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportPanel
          icon={Package}
          title="By Property / Product"
          subtitle="Interest distribution across inventory — click to filter"
        >
          <HorizontalBreakdownBars
            items={byProduct}
            activeKeys={selectedProducts}
            onSelect={onToggleProduct ? (item) => onToggleProduct(item.key) : undefined}
            currency={currency}
            emptyMsg="No property interests logged in this period."
          />
        </ReportPanel>

        <ReportPanel
          icon={PhoneCall}
          title={secondaryView === "priority" ? "Leads by Priority" : "Top Call Dispositions"}
          subtitle={
            secondaryView === "priority"
              ? "Urgency mix (High / Medium / Low)"
              : "Connected vs unanswered call outcomes"
          }
          action={
            <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px]">
              {[
                { id: "priority", label: "Priority" },
                { id: "disposition", label: "Call Outcomes" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSecondaryView(t.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-md font-medium transition-colors",
                    secondaryView === t.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          }
        >
          <HorizontalBreakdownBars
            items={secondaryView === "priority" ? byPriority : byDisposition}
            currency={currency}
            emptyMsg={
              secondaryView === "priority"
                ? "No priority tags on matching leads."
                : "No calls logged in this date window."
            }
          />
        </ReportPanel>
      </div>
    </div>
  );
}
