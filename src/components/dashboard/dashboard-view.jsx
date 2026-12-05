"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowUpRight, Check, Clock, PhoneCall, RefreshCw, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dashboardApi } from "@/lib/api/dashboard";
import { usersApi } from "@/lib/api/users";
import { whatsappAccountsApi } from "@/lib/api/whatsapp";
import { STAGE_FROM_API, SOURCE_FROM_API } from "@/lib/api/mappers";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

const SETUP_DISMISSED_KEY = "smoothsales_setup_checklist_dismissed";

const SCOPE_LABEL = {
  workspace: "Whole workspace",
  team: "You and your team",
  mine: "Your leads",
};

// Stages shown in the pipeline panel, in funnel order. LOST / JUNK are summarised separately.
const OPEN_STAGES = ["NEW", "CONTACTED", "QUALIFIED", "SITE_VISIT_SCHEDULED", "SITE_VISIT_DONE", "NEGOTIATION", "BOOKED"];

function formatNumber(value) {
  return new Intl.NumberFormat("en-IN").format(Number(value) || 0);
}

function formatMoney(value, currency) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      notation: Number(value) >= 100000 ? "compact" : "standard",
      maximumFractionDigits: Number(value) >= 100000 ? 1 : 0,
    }).format(Number(value) || 0);
  } catch {
    return formatNumber(value);
  }
}

function timeAgo(iso) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days}d ago`;
}

function sourceLabel(source) {
  if (!source) return "Other";
  return SOURCE_FROM_API[source] || source.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function Panel({ title, meta, action, children, className }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            {meta && <p className="text-xs text-muted-foreground">{meta}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

/** One cell of the work queue: the numbers a rep must act on, each a link to the list behind it. */
function QueueCell({ label, value, hint, href, tone = "neutral" }) {
  const urgent = tone === "danger" && value > 0;
  const warn = tone === "warning" && value > 0;
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex flex-col gap-1 px-4 py-4 transition-colors duration-150",
        "hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      )}
    >
      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span
        className={cn(
          "tabular text-[28px] font-semibold leading-none tracking-tight",
          urgent ? "text-destructive" : warn ? "text-warning" : "text-foreground"
        )}
      >
        {formatNumber(value)}
      </span>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {hint}
        <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100" aria-hidden />
      </span>
    </Link>
  );
}

function Metric({ label, value, sub }) {
  return (
    <div className="space-y-0.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="tabular text-lg font-semibold text-foreground">{value}</div>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-overlay">
      <div className="font-medium text-foreground">{row.label}</div>
      <div className="tabular text-muted-foreground">{formatNumber(row.leads)} leads</div>
    </div>
  );
}

function SetupChecklist({ overview }) {
  const [state, setState] = useState({ loading: true, teamSize: 0, whatsapp: 0 });
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try { setDismissed(localStorage.getItem(SETUP_DISMISSED_KEY) === "true"); } catch { setDismissed(false); }
    let cancelled = false;
    Promise.allSettled([usersApi.team(), whatsappAccountsApi.list()]).then(([team, accounts]) => {
      if (cancelled) return;
      setState({
        loading: false,
        teamSize: team.status === "fulfilled" && Array.isArray(team.value) ? team.value.length : 0,
        whatsapp: accounts.status === "fulfilled" && Array.isArray(accounts.value) ? accounts.value.length : 0,
      });
    });
    return () => { cancelled = true; };
  }, []);

  const steps = [
    { id: "lead", label: "Add or import your first leads", done: overview.kpis.totalLeads > 0, href: "/leads/active" },
    { id: "team", label: "Invite your sales team", done: state.teamSize > 1, href: "/teams" },
    { id: "whatsapp", label: "Connect a WhatsApp number", done: state.whatsapp > 0, href: "/whatsapp/connect" },
    { id: "source", label: "Connect a lead source (Meta, Google, website)", done: overview.leadsBySource.some((s) => s.source !== "MANUAL" && s.source !== "IMPORT"), href: "/integrations" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (dismissed || state.loading || doneCount === steps.length) return null;

  const dismiss = () => {
    setDismissed(true);
    try { localStorage.setItem(SETUP_DISMISSED_KEY, "true"); } catch {}
  };

  return (
    <Panel
      title="Finish setting up your workspace"
      meta={`${doneCount} of ${steps.length} done`}
      action={
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={dismiss} aria-label="Hide setup checklist">
          <X className="h-4 w-4" />
        </Button>
      }
    >
      <ol className="grid gap-1 sm:grid-cols-2">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors duration-150 hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                  step.done ? "border-success bg-success text-success-foreground" : "border-input"
                )}
                aria-hidden
              >
                {step.done && <Check className="h-3 w-3" />}
              </span>
              <span className={cn(step.done ? "text-muted-foreground line-through" : "text-foreground")}>{step.label}</span>
              <span className="sr-only">{step.done ? "(done)" : "(to do)"}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-[108px] w-full rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[280px] rounded-lg lg:col-span-2" />
        <Skeleton className="h-[280px] rounded-lg" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[240px] rounded-lg" />
        <Skeleton className="h-[240px] rounded-lg" />
      </div>
    </div>
  );
}

export function DashboardView() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [activities, setActivities] = useState([]);
  const [activityError, setActivityError] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (signal) => {
    setError(null);
    try {
      const [data, feed] = await Promise.allSettled([
        dashboardApi.overview({ signal }),
        dashboardApi.activities({ signal }),
      ]);
      if (signal?.aborted) return;
      if (data.status === "rejected") throw data.reason;
      setOverview(data.value);
      setActivities(feed.status === "fulfilled" && Array.isArray(feed.value) ? feed.value : []);
      setActivityError(feed.status === "rejected");
    } catch (err) {
      if (err?.name !== "AbortError") setError(err?.message || "Could not load the dashboard");
    } finally {
      if (!signal?.aborted) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const refresh = () => { setRefreshing(true); load(); };

  const trend = useMemo(
    () =>
      (overview?.leadTrend || []).map((row) => {
        const d = new Date(`${row.date}T00:00:00`);
        return {
          ...row,
          short: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          label: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
        };
      }),
    [overview]
  );

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  })();
  const firstName = (user?.name || "").split(" ")[0];

  const header = (
    <PageHeader
      title={firstName ? `${greeting}, ${firstName}` : "Dashboard"}
      subtitle={
        overview
          ? `${SCOPE_LABEL[overview.scope] || "Overview"} · ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}`
          : "Your leads, follow-ups and pipeline at a glance"
      }
      actions={
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading || refreshing} className="gap-1.5">
          <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} aria-hidden />
          Refresh
        </Button>
      }
    />
  );

  if (loading) return (<div>{header}<DashboardSkeleton /></div>);

  if (error || !overview) {
    return (
      <div>
        {header}
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-foreground">The dashboard could not load</div>
            <div className="text-muted-foreground">{error || "No data returned."}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => { setLoading(true); load(); }}>Try again</Button>
        </div>
      </div>
    );
  }

  const k = overview.kpis;
  const delta = k.newLeadsToday - k.newLeadsYesterday;
  const stageRows = OPEN_STAGES.map((stage) => ({ stage, count: overview.leadsByStage?.[stage] || 0 }));
  const maxStage = Math.max(1, ...stageRows.map((r) => r.count));
  const closedOut = (overview.leadsByStage?.LOST || 0) + (overview.leadsByStage?.JUNK || 0);
  const sources = (overview.leadsBySource || []).slice(0, 6);
  const sourceTotal = sources.reduce((sum, s) => sum + s.leads, 0) || 1;
  const trendTotal = trend.reduce((sum, r) => sum + r.leads, 0);

  return (
    <div className="space-y-6">
      {header}

      {/* Work queue: the focal row. Every number opens the list behind it. */}
      <section aria-label="Your work queue" className="overflow-hidden rounded-lg border border-border bg-card">
        <div
          className={cn(
            "grid grid-cols-2 divide-border [&>*]:border-border",
            k.unassignedLeads != null ? "lg:grid-cols-4" : "lg:grid-cols-3",
            "max-lg:[&>*:nth-child(odd)]:border-r max-lg:[&>*:nth-child(n+3)]:border-t lg:divide-x"
          )}
        >
          <QueueCell label="Overdue follow-ups" value={k.followupsOverdue} hint="Past their due time" href="/activities?bucket=overdue" tone="danger" />
          <QueueCell label="Due today" value={k.followupsDueToday} hint="Follow-ups for today" href="/activities?bucket=today" tone="warning" />
          <QueueCell label="Untouched new leads" value={k.untouchedNewLeads} hint="New for over 24 hours" href="/leads/active" tone="warning" />
          {k.unassignedLeads != null && (
            <QueueCell label="Unassigned" value={k.unassignedLeads} hint="No owner yet" href="/leads/distributions" tone="warning" />
          )}
        </div>
      </section>

      <SetupChecklist overview={overview} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="New leads"
          meta={`Last 14 days · ${formatNumber(trendTotal)} total`}
          action={
            <div className="text-right">
              <div className="tabular text-xl font-semibold text-foreground">{formatNumber(k.newLeadsToday)}</div>
              <div className={cn("tabular text-xs", delta > 0 ? "text-success" : delta < 0 ? "text-warning" : "text-muted-foreground")}>
                today · {delta === 0 ? "same as" : `${delta > 0 ? "+" : ""}${delta} vs`} yesterday
              </div>
            </div>
          }
        >
          {trendTotal === 0 ? (
            <div className="flex h-[200px] flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm text-muted-foreground">No new leads in the last 14 days.</p>
              <Button asChild size="sm" variant="outline"><Link href="/integrations">Connect a lead source</Link></Button>
            </div>
          ) : (
            <div className="h-[200px]" role="img" aria-label={`New leads per day for the last 14 days, ${trendTotal} in total`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 4, right: 0, bottom: 0, left: -24 }}>
                  <XAxis dataKey="short" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip content={<TrendTooltip />} cursor={{ fill: "hsl(var(--accent))" }} />
                  <Bar dataKey="leads" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Today's activity" meta="Calls, WhatsApp and deals">
          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <Metric
              label="Calls"
              value={formatNumber(k.callsToday)}
              sub={k.callsToday ? `${formatNumber(k.callsConnectedToday)} connected · ${k.connectRate}%` : "None yet today"}
            />
            <Metric label="WhatsApp sent" value={formatNumber(k.whatsappSentToday)} sub="Messages today" />
            <Metric label="Open deals" value={formatMoney(k.openDealValue, overview.currency)} sub={`${formatNumber(k.openDeals)} in pipeline`} />
            <Metric label="Won this month" value={formatMoney(k.wonValueThisMonth, overview.currency)} sub={`${formatNumber(k.wonDealsThisMonth)} deals`} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button asChild size="sm" variant="outline" className="gap-1.5"><Link href="/leads/active"><PhoneCall className="h-3.5 w-3.5" aria-hidden />Start calling</Link></Button>
            <Button asChild size="sm" variant="ghost"><Link href="/deals">Open pipeline</Link></Button>
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Pipeline by stage" meta={`${formatNumber(k.totalLeads)} leads · ${formatNumber(closedOut)} lost or junk`}>
          {k.totalLeads === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Leads appear here by stage once you add them.</p>
          ) : (
            <ul className="space-y-2.5">
              {stageRows.map(({ stage, count }) => (
                <li key={stage} className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3 text-sm">
                  <span className="truncate text-muted-foreground">{STAGE_FROM_API[stage] || stage}</span>
                  <span className="h-2 overflow-hidden rounded-sm bg-muted" aria-hidden>
                    <span
                      className={cn("block h-full rounded-sm", stage === "BOOKED" ? "bg-success" : "bg-primary/70")}
                      style={{ width: `${(count / maxStage) * 100}%` }}
                    />
                  </span>
                  <span className="tabular text-right font-medium text-foreground">{formatNumber(count)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Where leads come from" meta="Last 30 days">
          {sources.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No leads in the last 30 days.</p>
          ) : (
            <ul className="divide-y divide-border">
              {sources.map((s) => (
                <li key={s.source} className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                  <span className="truncate text-foreground">{sourceLabel(s.source)}</span>
                  <span className="flex items-center gap-3">
                    <span className="tabular w-10 text-right text-xs text-muted-foreground">{Math.round((s.leads / sourceTotal) * 100)}%</span>
                    <span className="tabular w-12 text-right font-medium text-foreground">{formatNumber(s.leads)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" meta="Latest changes across leads, calls and messages">
        {activityError ? (
          <p className="text-sm text-muted-foreground">Recent activity could not load. <button type="button" onClick={refresh} className="font-medium text-primary underline-offset-2 hover:underline">Retry</button></p>
        ) : activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has happened yet. Calls, stage changes and messages show up here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {activities.slice(0, 10).map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="truncate text-foreground">{a.message}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {[a.customerName, a.performedByName && `by ${a.performedByName}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular">
                  <Clock className="h-3 w-3" aria-hidden />
                  <time dateTime={a.ts}>{timeAgo(a.ts)}</time>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
