"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  MessageSquare,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { reportsApi } from "@/lib/api/reports";
import { cn } from "@/lib/utils";
import { ReportPanel, ReportTooltip } from "./reports-breakdown-charts";
import { CHART_PALETTE, fmtDur, fmtN } from "./reports-formatters";

export function CallsDeepTab({ data }) {
  const k = data?.kpis || {};
  const byDate = data?.byDate || [];
  const byDisposition = data?.byDisposition || [];
  const agentBars = useMemo(
    () =>
      (data?.byUser || [])
        .filter((u) => !u.unassigned && u.callsHandled > 0)
        .slice(0, 8)
        .map((u) => ({
          name: u.name,
          callsHandled: u.callsHandled,
          callsConnected: u.callsConnected,
          missedCalls: u.missedCalls,
        })),
    [data?.byUser]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Calls</span>
            <Phone className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">{fmtN(k.totalCalls)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{k.connectRatePct || 0}% connect rate</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Incoming / Outgoing</span>
            <PhoneIncoming className="h-4 w-4 text-info" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
            {fmtN(k.incomingCalls)} <span className="text-sm font-normal text-muted-foreground">/ {fmtN(k.outgoingCalls)}</span>
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1">
            <PhoneOutgoing className="h-3 w-3" /> {fmtN(k.campaignCalls)} dialer campaign
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Connected / Missed</span>
            <PhoneMissed className="h-4 w-4 text-destructive" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
            <span className="text-success">{fmtN(k.connectedCalls)}</span>{" "}
            <span className="text-sm font-normal text-muted-foreground">/</span>{" "}
            <span className="text-destructive">{fmtN(k.missedCalls)}</span>
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{k.missRatePct || 0}% missed / RNR</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Talk Time &amp; Avg</span>
            <Clock className="h-4 w-4 text-warning" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">{fmtDur(k.totalTalkSeconds)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Avg {fmtDur(k.avgCallSeconds)} per call</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ReportPanel title="Connect Rate Trend" subtitle="Call connect % across the selected timeframe">
          {byDate.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">No call timeline data available.</p>
          ) : (
            <div className="h-[240px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={byDate} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="callConnGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<ReportTooltip />} />
                  <Area type="monotone" dataKey="connectRatePct" name="Connect %" stroke="hsl(var(--chart-1))" fill="url(#callConnGrad)" strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ReportPanel>

        <ReportPanel title="Agent Call Volume" subtitle="Connected vs missed calls per rep">
          {agentBars.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">No agent call activity in this period.</p>
          ) : (
            <div className="h-[240px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agentBars} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<ReportTooltip />} cursor={{ fill: "hsl(var(--accent) / 0.4)" }} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="callsConnected" name="Connected" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                  <Bar dataKey="missedCalls" name="Missed" fill="hsl(var(--destructive) / 0.8)" radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ReportPanel>
      </div>

      <ReportPanel title="Call Dispositions Breakdown" subtitle="Detailed call outcome counts across filtered calls">
        {byDisposition.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">No call dispositions recorded.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {byDisposition.map((d) => (
              <div key={d.key} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 text-xs">
                <span className="font-medium text-foreground truncate">{d.label}</span>
                <span className="font-mono tabular-nums shrink-0">
                  <strong>{fmtN(d.count)}</strong>
                  <span className="text-muted-foreground ml-1.5">({d.percentage}%)</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </ReportPanel>
    </div>
  );
}

export function WhatsAppDeepTab({ data }) {
  const k = data?.kpis || {};
  const byDate = data?.byDate || [];

  const pieData = useMemo(
    () =>
      [
        { name: "Read", value: Number(k.waRead || 0), color: "hsl(var(--success))" },
        {
          name: "Delivered (Unread)",
          value: Math.max(0, Number(k.waDelivered || 0) - Number(k.waRead || 0)),
          color: "hsl(var(--chart-1))",
        },
        {
          name: "Sent (Pending / Undelivered)",
          value: Math.max(0, Number(k.waSent || 0) - Number(k.waDelivered || 0)),
          color: "hsl(var(--muted-foreground))",
        },
      ].filter((d) => d.value > 0),
    [k]
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Messages Sent</span>
            <MessageSquare className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">{fmtN(k.waSent)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Outbound campaign &amp; chat</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Delivered</span>
            <CheckCircle2 className="h-4 w-4 text-info" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">{fmtN(k.waDelivered)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{k.waDeliveryRatePct || 0}% delivery rate</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Read</span>
            <TrendingUp className="h-4 w-4 text-success" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-success">{fmtN(k.waRead)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{k.waReadRatePct || 0}% read rate</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Inbound Replies</span>
            <MessageSquare className="h-4 w-4 text-warning" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums">{fmtN(k.waReplied)}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Customer replies received</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ReportPanel className="lg:col-span-7" title="WhatsApp Volume Over Time" subtitle="Sent, delivered and read breakdown">
          {byDate.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">No WhatsApp messages in this period.</p>
          ) : (
            <div className="h-[240px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDate} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<ReportTooltip />} cursor={{ fill: "hsl(var(--accent) / 0.4)" }} />
                  <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="waSent" name="Sent" fill="hsl(var(--chart-1) / 0.4)" radius={[3, 3, 0, 0]} maxBarSize={20} isAnimationActive={false} />
                  <Bar dataKey="waDelivered" name="Delivered" fill="hsl(var(--chart-3))" radius={[3, 3, 0, 0]} maxBarSize={20} isAnimationActive={false} />
                  <Bar dataKey="waRead" name="Read" fill="hsl(var(--success))" radius={[3, 3, 0, 0]} maxBarSize={20} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ReportPanel>

        <ReportPanel className="lg:col-span-5" title="Delivery Funnel" subtitle="Message engagement split">
          {pieData.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted-foreground">No outbound messages sent in this range.</p>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="h-[175px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={48} outerRadius={74} paddingAngle={3} dataKey="value" isAnimationActive={false}>
                      {pieData.map((d, i) => (
                        <Cell key={d.name} fill={d.color || CHART_PALETTE[i]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => fmtN(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-1.5">
                {pieData.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                      {d.name}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">{fmtN(d.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ReportPanel>
      </div>
    </div>
  );
}

export function ExportHistoryTab({ onGenerateServerCsv, exporting }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const page = await reportsApi.list({ size: 25 });
      setItems(page?.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <ReportPanel
      icon={FileSpreadsheet}
      title="Generated Export History"
      subtitle="Server-generated CSV exports available for re-download"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={loadHistory}>
            <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            disabled={Boolean(exporting)}
            onClick={async () => {
              await onGenerateServerCsv({ type: "CUSTOMER", label: "Leads (CSV)" });
              loadHistory();
            }}
          >
            <Download className="h-3 w-3" />
            Generate Leads CSV
          </Button>
        </div>
      }
    >
      {loading && items.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Loading export history...</p>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">
          No server CSV exports generated yet. Use Export CSV above to queue one.
        </p>
      ) : (
        <div className="-mx-4 -mb-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-xs">
            <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left font-semibold">Report Name</th>
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">Type</th>
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">Range</th>
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">Status</th>
                <th scope="col" className="px-3 py-2.5 text-left font-semibold">Requested By</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {items.map((r) => (
                <tr key={r.id} className="h-10 hover:bg-muted/35">
                  <td className="px-4 py-2 font-medium text-foreground">{r.name}</td>
                  <td className="px-3 py-2"><Badge variant="outline" className="text-[10px]">{r.type}</Badge></td>
                  <td className="px-3 py-2 font-mono text-muted-foreground">{r.range || "30days"}</td>
                  <td className="px-3 py-2">
                    <Badge
                      variant={r.status === "FAILED" ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.requestedByName || "—"}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={async () => {
                        try {
                          await reportsApi.download(r.id, `${r.name || "report"}.csv`);
                        } catch (err) {
                          toast.error(err?.message || "Download failed");
                        }
                      }}
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ReportPanel>
  );
}
