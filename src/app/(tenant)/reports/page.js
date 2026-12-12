"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, AreaChart, Area } from "recharts";
import { AlertTriangle, ArrowDown, ArrowUp, Download, Phone, MessageSquare, TrendingUp, Users, Target, Clock, CheckCircle, XCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { reportsApi } from "@/lib/api/reports";
import { cn } from "@/lib/utils";

const RANGES = [{ id: "7d", label: "7 days" }, { id: "30d", label: "30 days" }, { id: "90d", label: "90 days" }];
const EXPORTS = [{ type: "CUSTOMER", label: "Leads (CSV)" }, { type: "CALL", label: "Call log (CSV)" }, { type: "TEAM", label: "Team (CSV)" }];
const AGENT_COLS = [
  { key: "agentName", label: "Agent", align: "left" },
  { key: "callsHandled", label: "Calls" },
  { key: "callsConnected", label: "Connected" },
  { key: "connectRate", label: "Connect %", suffix: "%" },
  { key: "talkTimeSeconds", label: "Talk time", fmt: "dur" },
  { key: "avgDuration", label: "Avg call", fmt: "dur" },
  { key: "leadsAssigned", label: "New leads" },
  { key: "leadsWorked", label: "Worked" },
  { key: "conversions", label: "Booked" },
  { key: "conversionRate", label: "Conv %", suffix: "%" },
];
const FUNNEL_COLORS = ["#6366f1","#8b5cf6","#a78bfa","#c4b5fd","#ddd6fe"];
const PIE_COLORS = ["hsl(var(--primary))","hsl(var(--primary) / 0.5)","hsl(var(--muted-foreground))"];

const fmtN = (n) => new Intl.NumberFormat("en-IN").format(Number(n) || 0);
function dur(s) {
  const sec = Number(s) || 0;
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? h + "h " + m + "m" : m + "m " + (sec % 60) + "s";
}

function Panel({ title, meta, children, className, action }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div><h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {meta && <p className="text-xs text-muted-foreground">{meta}</p>}</div>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function KPI({ icon: Icon, label, value, sub, color = "text-primary" }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4 flex items-start gap-3">
      <div className={cn("mt-0.5 rounded-md p-2 bg-muted", color)}><Icon className="h-4 w-4" /></div>
      <div><div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold text-foreground tabular">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}</div>
    </div>
  );
}

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-overlay">
      <div className="mb-1 font-medium text-foreground">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex justify-between gap-4 text-muted-foreground">
          <span>{p.name}</span>
          <span className="text-foreground">{fmtN(p.value)}{p.dataKey === "connectRate" ? "%" : ""}</span>
        </div>
      ))}
    </div>
  );
}

function Empty({ msg }) { return <p className="py-10 text-center text-sm text-muted-foreground">{msg}</p>; }
function OverviewTab({ data, range }) {
  const steps = data.funnel.filter((s) => !s.outcome);
  const lost = data.funnel.find((s) => s.outcome);
  const created = steps[0]?.value || 0;
  const booked = steps[steps.length - 1]?.value || 0;
  const totals = useMemo(() => data.daily.reduce(
    (acc, d) => ({ sent: acc.sent + (d.sent || 0), delivered: acc.delivered + (d.delivered || 0), read: acc.read + (d.read || 0) }),
    { sent: 0, delivered: 0, read: 0 }
  ), [data.daily]);
  const totalCalls = useMemo(() => data.agents.reduce((s, a) => s + (a.callsHandled || 0), 0), [data.agents]);
  const totalConnected = useMemo(() => data.agents.reduce((s, a) => s + (a.callsConnected || 0), 0), [data.agents]);
  const avgConnect = totalCalls > 0 ? Math.round((totalConnected / totalCalls) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPI icon={Users} label="Leads created" value={fmtN(created)} sub={range + " period"} color="text-primary" />
        <KPI icon={CheckCircle} label="Booked" value={fmtN(booked)} sub={created ? Math.round((booked / created) * 100) + "% conversion" : "—"} color="text-green-500" />
        <KPI icon={Phone} label="Calls made" value={fmtN(totalCalls)} sub={avgConnect + "% connect rate"} color="text-blue-500" />
        <KPI icon={MessageSquare} label="WA sent" value={fmtN(totals.sent)} sub={fmtN(totals.read) + " read"} color="text-violet-500" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-2" title="Lead funnel" meta="Leads created in this period by stage reached"
          action={<div className="text-right"><div className="tabular text-xl font-semibold text-foreground">{created ? Math.round((booked / created) * 100) + "%" : "—"}</div><div className="text-xs text-muted-foreground">booked</div></div>}
        >
          {created === 0 ? <Empty msg="No leads created in this period." /> : (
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
                        <span className="font-medium text-foreground">{fmtN(step.value)}</span>
                        {drop != null && drop > 0 && <span className="ml-2 text-xs">-{drop}%</span>}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-sm bg-muted">
                      <div className={cn("h-full rounded-sm", i === steps.length - 1 ? "bg-green-500" : "bg-primary/70")} style={{ width: pct + "%" }} />
                    </div>
                  </li>
                );
              })}
              {lost && <li className="flex justify-between border-t border-border pt-3 text-sm text-muted-foreground"><span>{lost.name}</span><span className="tabular">{fmtN(lost.value)}</span></li>}
            </ol>
          )}
        </Panel>
        <Panel className="lg:col-span-3" title="Daily activity" meta={fmtN(totals.sent) + " sent · " + fmtN(totals.delivered) + " delivered · " + fmtN(totals.read) + " read"}>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.daily} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={20} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis yAxisId="msgs" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis yAxisId="rate" orientation="right" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} width={40} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--accent))" }} />
                <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="msgs" dataKey="sent" name="WA Sent" fill="hsl(var(--primary) / 0.35)" isAnimationActive={false} maxBarSize={18} />
                <Bar yAxisId="msgs" dataKey="read" name="WA Read" fill="hsl(var(--primary))" isAnimationActive={false} maxBarSize={18} />
                <Line yAxisId="rate" dataKey="connectRate" name="Call connect %" stroke="hsl(var(--warning))" dot={false} strokeWidth={2} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function AgentTab({ agents: raw }) {
  const [sort, setSort] = useState({ key: "callsHandled", dir: "desc" });
  const agents = useMemo(() => {
    const rows = [...raw];
    rows.sort((a, b) => {
      const av = a[sort.key], bv = b[sort.key];
      const cmp = typeof av === "string" ? String(av).localeCompare(String(bv)) : (Number(av) || 0) - (Number(bv) || 0);
      return sort.dir === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [raw, sort]);
  const toggle = (key) => setSort((s) => s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "agentName" ? "asc" : "desc" });
  const top5 = useMemo(() => [...raw].sort((a, b) => (b.callsHandled || 0) - (a.callsHandled || 0)).slice(0, 5), [raw]);

  return (
    <div className="space-y-6">
      {top5.length > 0 && (
        <Panel title="Top agents by calls" meta="Call volume vs connected">
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top5} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="agentName" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--accent))" }} />
                <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="callsHandled" name="Calls" fill="hsl(var(--primary) / 0.5)" isAnimationActive={false} maxBarSize={32} radius={[3,3,0,0]} />
                <Bar dataKey="callsConnected" name="Connected" fill="hsl(var(--primary))" isAnimationActive={false} maxBarSize={32} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}
      <Panel title="Agent scorecard" meta="Calls made and leads created. Booked = leads at booked stage.">
        {agents.length === 0 ? <Empty msg="No calls or new leads for anyone you manage in this period." /> : (
          <div className="-mx-4 -mb-4 overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border">
                  {AGENT_COLS.map((col) => {
                    const active = sort.key === col.key;
                    return (
                      <th key={col.key} scope="col" className={cn("px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground", col.align === "left" ? "text-left" : "text-right")}>
                        <button type="button" onClick={() => toggle(col.key)} className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", active && "text-foreground")}>
                          {col.label}{active && (sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {agents.map((row) => (
                  <tr key={row.agentId || row.agentName} className="h-10 hover:bg-accent/40">
                    {AGENT_COLS.map((col) => (
                      <td key={col.key} className={cn("px-4", col.align === "left" ? "text-left font-medium text-foreground" : "tabular text-right text-foreground")}>
                        {col.fmt === "dur" ? dur(row[col.key]) : col.align === "left" ? row[col.key] : fmtN(row[col.key]) + (col.suffix || "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function CallTab({ agents, daily }) {
  const totalCalls = useMemo(() => agents.reduce((s, a) => s + (a.callsHandled || 0), 0), [agents]);
  const totalConnected = useMemo(() => agents.reduce((s, a) => s + (a.callsConnected || 0), 0), [agents]);
  const totalTalk = useMemo(() => agents.reduce((s, a) => s + (a.talkTimeSeconds || 0), 0), [agents]);
  const avgConnect = totalCalls > 0 ? Math.round((totalConnected / totalCalls) * 100) : 0;
  const agentBar = useMemo(() => [...agents].filter((a) => a.callsHandled > 0).sort((a, b) => (b.callsHandled || 0) - (a.callsHandled || 0)).slice(0, 8).map((a) => ({ name: a.agentName, calls: a.callsHandled, connected: a.callsConnected })), [agents]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPI icon={Phone} label="Total calls" value={fmtN(totalCalls)} color="text-blue-500" />
        <KPI icon={CheckCircle} label="Connected" value={fmtN(totalConnected)} sub={avgConnect + "% connect rate"} color="text-green-500" />
        <KPI icon={XCircle} label="Not connected" value={fmtN(totalCalls - totalConnected)} color="text-red-500" />
        <KPI icon={Clock} label="Total talk time" value={dur(totalTalk)} color="text-violet-500" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Connect rate trend" meta="Daily call connect % over the period">
          {daily.length === 0 ? <Empty msg="No call data in this period." /> : (
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={20} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<Tip />} />
                  <Area dataKey="connectRate" name="Connect %" stroke="hsl(var(--primary))" fill="url(#cg)" strokeWidth={2} dot={false} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Agent call volume" meta="Calls handled vs connected per agent">
          {agentBar.length === 0 ? <Empty msg="No agent call data." /> : (
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agentBar} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--accent))" }} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="calls" name="Calls" fill="hsl(var(--primary) / 0.4)" isAnimationActive={false} maxBarSize={28} radius={[3,3,0,0]} />
                  <Bar dataKey="connected" name="Connected" fill="hsl(var(--primary))" isAnimationActive={false} maxBarSize={28} radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function WhatsAppTab({ daily }) {
  const totals = useMemo(() => daily.reduce(
    (acc, d) => ({ sent: acc.sent + (d.sent || 0), delivered: acc.delivered + (d.delivered || 0), read: acc.read + (d.read || 0) }),
    { sent: 0, delivered: 0, read: 0 }
  ), [daily]);
  const deliveryRate = totals.sent > 0 ? Math.round((totals.delivered / totals.sent) * 100) : 0;
  const readRate = totals.delivered > 0 ? Math.round((totals.read / totals.delivered) * 100) : 0;
  const pieData = [
    { name: "Read", value: totals.read },
    { name: "Delivered (unread)", value: Math.max(0, totals.delivered - totals.read) },
    { name: "Sent (undelivered)", value: Math.max(0, totals.sent - totals.delivered) },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <KPI icon={MessageSquare} label="Messages sent" value={fmtN(totals.sent)} color="text-violet-500" />
        <KPI icon={CheckCircle} label="Delivered" value={fmtN(totals.delivered)} sub={deliveryRate + "% delivery rate"} color="text-blue-500" />
        <KPI icon={TrendingUp} label="Read" value={fmtN(totals.read)} sub={readRate + "% read rate"} color="text-green-500" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Daily WhatsApp activity" meta="Sent, delivered and read messages per day">
          {daily.length === 0 ? <Empty msg="No WhatsApp data in this period." /> : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 4, right: 0, bottom: 0, left: -20 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={20} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--accent))" }} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="sent" name="Sent" fill="hsl(var(--primary) / 0.3)" isAnimationActive={false} maxBarSize={18} />
                  <Bar dataKey="delivered" name="Delivered" fill="hsl(var(--primary) / 0.6)" isAnimationActive={false} maxBarSize={18} />
                  <Bar dataKey="read" name="Read" fill="hsl(var(--primary))" isAnimationActive={false} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel className="lg:col-span-2" title="Message funnel" meta="Breakdown of message outcomes">
          {totals.sent === 0 ? <Empty msg="No messages sent in this period." /> : (
            <div className="flex flex-col items-center gap-4">
              <div className="h-[160px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value" isAnimationActive={false}>
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => fmtN(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-1.5">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[i] }} /><span className="text-muted-foreground">{d.name}</span></div>
                    <span className="tabular font-medium text-foreground">{fmtN(d.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function LeadTab({ funnel }) {
  const steps = funnel.filter((s) => !s.outcome);
  const lost = funnel.find((s) => s.outcome);
  const created = steps[0]?.value || 0;
  const siteVisit = steps.find((s) => s.name === "Site visit")?.value || 0;
  const booked = steps[steps.length - 1]?.value || 0;

  const barData = steps.map((s, i) => ({ name: s.name, value: s.value, fill: FUNNEL_COLORS[Math.min(i, FUNNEL_COLORS.length - 1)] }));
  const dropData = steps.slice(1).map((step, i) => {
    const prev = steps[i].value;
    const dropped = Math.max(0, prev - step.value);
    return { name: step.name, retained: step.value, dropPct: prev > 0 ? Math.round((dropped / prev) * 100) : 0 };
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <KPI icon={Users} label="Leads created" value={fmtN(created)} color="text-primary" />
        <KPI icon={Target} label="Reached site visit" value={fmtN(siteVisit)} sub={created ? Math.round((siteVisit / created) * 100) + "% of created" : "—"} color="text-amber-500" />
        <KPI icon={CheckCircle} label="Booked" value={fmtN(booked)} sub={created ? Math.round((booked / created) * 100) + "% conversion" : "—"} color="text-green-500" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Funnel stage volumes" meta="Lead count at each pipeline stage">
          {created === 0 ? <Empty msg="No leads in this period." /> : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 60 }}>
                  <CartesianGrid horizontal={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} width={60} />
                  <Tooltip content={<Tip />} cursor={{ fill: "hsl(var(--accent))" }} />
                  <Bar dataKey="value" name="Leads" isAnimationActive={false} maxBarSize={20} radius={[0,3,3,0]}>
                    {barData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Stage drop-off" meta="Leads lost between each stage transition">
          {dropData.length === 0 ? <Empty msg="Not enough funnel data." /> : (
            <div className="space-y-3 pt-1">
              {dropData.map((d) => (
                <div key={d.name}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span className="text-foreground">To {d.name}</span>
                    <span className="tabular text-muted-foreground">
                      <span className="font-medium text-foreground">{fmtN(d.retained)}</span>
                      {d.dropPct > 0 && <span className="ml-2 text-xs text-red-500">-{d.dropPct}% drop</span>}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-sm bg-muted">
                    <div className="h-full rounded-sm bg-primary/60" style={{ width: created ? (d.retained / created) * 100 + "%" : "0%" }} />
                  </div>
                </div>
              ))}
              {lost && <div className="flex justify-between border-t border-border pt-3 text-sm"><span className="text-muted-foreground">{lost.name}</span><span className="tabular font-medium text-red-500">{fmtN(lost.value)}</span></div>}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const [range, setRange] = useState("30d");
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState({ funnel: [], agents: [], daily: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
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
    const c = new AbortController();
    load(range, c.signal);
    return () => c.abort();
  }, [range, load]);

  const exportCsv = async (opt) => {
    setExporting(opt.type);
    try {
      const rl = RANGES.find((r) => r.id === range)?.label || range;
      await reportsApi.exportCsv({ type: opt.type, range, name: opt.label.replace(" (CSV)", "") + " - last " + rl });
      toast.success("Export downloaded");
    } catch (err) {
      toast.error(err?.message || "Export failed");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        subtitle="Lead conversion, team performance and messaging analytics"
        actions={
          <>
            <div role="radiogroup" aria-label="Date range" className="flex rounded-md border border-border p-0.5">
              {RANGES.map((r) => (
                <button key={r.id} role="radio" aria-checked={range === r.id} onClick={() => setRange(r.id)}
                  className={cn("rounded-sm px-2.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    range === r.id ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {r.label}
                </button>
              ))}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5" disabled={Boolean(exporting)}>
                  <Download className="h-3.5 w-3.5" />
                  {exporting ? "Exporting..." : "Export"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {EXPORTS.map((opt) => <DropdownMenuItem key={opt.type} onSelect={() => exportCsv(opt)}>{opt.label}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-foreground">Reports could not load</div>
            <div className="text-muted-foreground">{error}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => load(range)}>Try again</Button>
        </div>
      ) : loading ? (
        <div className="space-y-6" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-[88px] rounded-lg" />)}
          </div>
          <div className="grid gap-6 lg:grid-cols-5">
            <Skeleton className="h-[300px] rounded-lg lg:col-span-2" />
            <Skeleton className="h-[300px] rounded-lg lg:col-span-3" />
          </div>
          <Skeleton className="h-[260px] rounded-lg" />
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-2">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="leads">Lead Analytics</TabsTrigger>
            <TabsTrigger value="calls">Call Analytics</TabsTrigger>
            <TabsTrigger value="whatsapp">WhatsApp</TabsTrigger>
            <TabsTrigger value="agents">Agent Scorecard</TabsTrigger>
          </TabsList>
          <TabsContent value="overview"><OverviewTab data={data} range={range} /></TabsContent>
          <TabsContent value="leads"><LeadTab funnel={data.funnel} /></TabsContent>
          <TabsContent value="calls"><CallTab agents={data.agents} daily={data.daily} /></TabsContent>
          <TabsContent value="whatsapp"><WhatsAppTab daily={data.daily} /></TabsContent>
          <TabsContent value="agents"><AgentTab agents={data.agents} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}
