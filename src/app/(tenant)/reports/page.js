"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowDown, ArrowUp, Download } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { reportsApi } from "@/lib/api/reports";
import { cn } from "@/lib/utils";

const RANGES = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
];

const EXPORTS = [
  { type: "CUSTOMER", label: "Leads (CSV)" },
  { type: "CALL", label: "Call log (CSV)" },
  { type: "TEAM", label: "Team (CSV)" },
];

const AGENT_COLUMNS = [
  { key: "agentName", label: "Agent", align: "left" },
  { key: "callsHandled", label: "Calls" },
  { key: "callsConnected", label: "Connected" },
  { key: "connectRate", label: "Connect %", suffix: "%" },
  { key: "talkTimeSeconds", label: "Talk time", format: "duration" },
  { key: "leadsAssigned", label: "New leads" },
  { key: "leadsWorked", label: "Worked" },
  { key: "conversions", label: "Booked" },
  { key: "conversionRate", label: "Conv. %", suffix: "%" },
];

const fmt = (n) => new Intl.NumberFormat("en-IN").format(Number(n) || 0);

function duration(seconds) {
  const s = Number(seconds) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

function Panel({ title, meta, children, className, action }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {meta && <p className="text-xs text-muted-foreground">{meta}</p>}
        </div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-overlay">
      <div className="mb-1 font-medium text-foreground">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="tabular flex justify-between gap-4 text-muted-foreground">
          <span>{p.name}</span>
          <span className="text-foreground">{fmt(p.value)}{p.dataKey === "connectRate" ? "%" : ""}</span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState({ funnel: [], agents: [], daily: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sort, setSort] = useState({ key: "callsHandled", dir: "desc" });
  const [exporting, setExporting] = useState(null);

  const load = useCallback(async (r, signal) => {
    setLoading(true);
    setError(null);
    try {
      const [funnel, agents, activity] = await Promise.all([
        reportsApi.funnel(r, { signal }),
        reportsApi.agents(r, { signal }),
        reportsApi.activity(r, { signal }),
      ]);
      setData({ funnel: funnel || [], agents: agents || [], daily: activity?.daily || [] });
    } catch (err) {
      if (err?.name !== "AbortError") setError(err?.message || "Could not load reports");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(range, controller.signal);
    return () => controller.abort();
  }, [range, load]);

  const steps = data.funnel.filter((s) => !s.outcome);
  const lost = data.funnel.find((s) => s.outcome);
  const created = steps[0]?.value || 0;
  const booked = steps[steps.length - 1]?.value || 0;

  const agents = useMemo(() => {
    const rows = [...data.agents];
    rows.sort((a, b) => {
      const av = a[sort.key], bv = b[sort.key];
      const cmp = typeof av === "string" ? String(av).localeCompare(String(bv)) : (Number(av) || 0) - (Number(bv) || 0);
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [data.agents, sort]);

  const totals = useMemo(() => data.daily.reduce(
    (acc, d) => ({ sent: acc.sent + (d.sent || 0), delivered: acc.delivered + (d.delivered || 0), read: acc.read + (d.read || 0) }),
    { sent: 0, delivered: 0, read: 0 }
  ), [data.daily]);

  const exportCsv = async (option) => {
    setExporting(option.type);
    try {
      const rangeLabel = RANGES.find((r) => r.id === range)?.label || range;
      await reportsApi.exportCsv({ type: option.type, range, name: `${option.label.replace(" (CSV)", "")} - last ${rangeLabel}` });
      toast.success("Export downloaded");
    } catch (err) {
      toast.error(err?.message || "Export failed");
    } finally {
      setExporting(null);
    }
  };

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "agentName" ? "asc" : "desc" }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Lead conversion, team performance and messaging activity"
        actions={
          <>
            <div role="radiogroup" aria-label="Date range" className="flex rounded-md border border-border p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  role="radio"
                  aria-checked={range === r.id}
                  onClick={() => setRange(r.id)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    range === r.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5" disabled={Boolean(exporting)}>
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  {exporting ? "Exporting…" : "Export"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {EXPORTS.map((option) => (
                  <DropdownMenuItem key={option.type} onSelect={() => exportCsv(option)}>{option.label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
          <div className="flex-1 text-sm"><div className="font-semibold text-foreground">Reports could not load</div><div className="text-muted-foreground">{error}</div></div>
          <Button size="sm" variant="outline" onClick={() => load(range)}>Try again</Button>
        </div>
      ) : loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading reports">
          <div className="grid gap-6 lg:grid-cols-5"><Skeleton className="h-[300px] rounded-lg lg:col-span-2" /><Skeleton className="h-[300px] rounded-lg lg:col-span-3" /></div>
          <Skeleton className="h-[260px] rounded-lg" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-5">
            <Panel
              className="lg:col-span-2"
              title="Lead funnel"
              meta="Leads created in this period, by how far they have got"
              action={
                <div className="text-right">
                  <div className="tabular text-xl font-semibold text-foreground">{created ? `${Math.round((booked / created) * 100)}%` : "—"}</div>
                  <div className="text-xs text-muted-foreground">booked</div>
                </div>
              }
            >
              {created === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No leads were created in this period.</p>
              ) : (
                <ol className="space-y-3">
                  {steps.map((step, i) => {
                    const pct = created ? (step.value / created) * 100 : 0;
                    const prev = i > 0 ? steps[i - 1].value : null;
                    const drop = prev ? Math.round(((prev - step.value) / prev) * 100) : null;
                    return (
                      <li key={step.name}>
                        <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-foreground">{step.name}</span>
                          <span className="tabular text-muted-foreground">
                            <span className="font-medium text-foreground">{fmt(step.value)}</span>
                            {drop != null && drop > 0 && <span className="ml-2 text-xs">−{drop}%</span>}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-sm bg-muted" aria-hidden>
                          <div className={cn("h-full rounded-sm", i === steps.length - 1 ? "bg-success" : "bg-primary/70")} style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                  {lost && (
                    <li className="flex justify-between border-t border-border pt-3 text-sm text-muted-foreground">
                      <span>{lost.name}</span>
                      <span className="tabular">{fmt(lost.value)}</span>
                    </li>
                  )}
                </ol>
              )}
            </Panel>

            <Panel
              className="lg:col-span-3"
              title="WhatsApp and calls per day"
              meta={`${fmt(totals.sent)} sent · ${fmt(totals.delivered)} delivered · ${fmt(totals.read)} read`}
            >
              <div className="h-[240px]" role="img" aria-label="Daily WhatsApp messages and call connect rate">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.daily} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                    <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={20} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis yAxisId="msgs" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis yAxisId="rate" orientation="right" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} width={40} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "hsl(var(--accent))" }} />
                    <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                    <Bar yAxisId="msgs" dataKey="sent" name="Sent" fill="hsl(var(--primary) / 0.35)" isAnimationActive={false} maxBarSize={18} />
                    <Bar yAxisId="msgs" dataKey="read" name="Read" fill="hsl(var(--primary))" isAnimationActive={false} maxBarSize={18} />
                    <Line yAxisId="rate" dataKey="connectRate" name="Call connect %" stroke="hsl(var(--warning))" dot={false} strokeWidth={2} isAnimationActive={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel title="Agent scorecard" meta="Calls made and leads created in this period. Booked = leads now at the booked stage.">
            {agents.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No calls or new leads for anyone you manage in this period.</p>
            ) : (
              <div className="-mx-4 -mb-4 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {AGENT_COLUMNS.map((col) => {
                        const active = sort.key === col.key;
                        return (
                          <th key={col.key} scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                            className={cn("px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground", col.align === "left" ? "text-left" : "text-right")}>
                            <button type="button" onClick={() => toggleSort(col.key)}
                              className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "text-foreground")}>
                              {col.label}
                              {active && (sort.dir === "asc" ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {agents.map((row) => (
                      <tr key={row.agentId || row.agentName} className="h-10 hover:bg-accent/40">
                        {AGENT_COLUMNS.map((col) => (
                          <td key={col.key} className={cn("px-4", col.align === "left" ? "text-left font-medium text-foreground" : "tabular text-right text-foreground")}>
                            {col.format === "duration" ? duration(row[col.key]) : col.align === "left" ? row[col.key] : `${fmt(row[col.key])}${col.suffix || ""}`}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
