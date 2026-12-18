"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  CalendarClock,
  IndianRupee,
  PhoneCall,
  Plus,
  RefreshCw,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/dashboard/stat-card";
import { ChartPanel } from "@/components/dashboard/chart-panel";
import { PipelineFunnelCard } from "@/components/dashboard/pipeline-funnel-card";
import { TatViolationsWidget } from "@/components/dashboard/tat-violations-widget";
import { PerformersCard } from "@/components/dashboard/performers-card";
import { RecentActivityCard } from "@/components/dashboard/recent-activity-card";
import { LeadSourceCard } from "@/components/dashboard/lead-source-card";
import { GoalTrackerCard } from "@/components/dashboard/goal-tracker-card";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { dashboardApi } from "@/lib/api/dashboard";
import { customersApi } from "@/lib/api/customers";
import { followupsApi } from "@/lib/api/followups";
import { leadToCustomerRequest } from "@/lib/api/mappers";
import { useCallOutcome } from "@/lib/call-outcome-context";
import { formatDurationCompact, formatINRCompact } from "@/lib/dashboard-formatters";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { subscribeCrmQueue } from "@/lib/realtime/crm-socket";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

const TIMEFRAMES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "90d", label: "90D" },
];

function periodTrendText(current, previous, rangeLabel) {
  const curr = Number(current || 0);
  const prev = Number(previous || 0);
  if (prev === 0) return { text: `${curr} new in ${rangeLabel}`, tone: curr > 0 ? "up" : "neutral" };
  const diffPct = Math.round(((curr - prev) * 100) / prev);
  const sign = diffPct > 0 ? "+" : "";
  return { text: `${curr} new (${sign}${diffPct}% vs prior)`, tone: diffPct > 0 ? "up" : diffPct < 0 ? "down" : "neutral" };
}

export function DashboardOverviewClient() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { openCallOutcomeDrawer } = useCallOutcome();
  const [range, setRange] = useState("7d");
  const [scope, setScope] = useState("team");
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const abortRef = useRef(null);

  const loadDashboard = useCallback(
    async ({ silent = false } = {}) => {
      if (!isAuthenticated) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      if (silent || overview) setRefreshing(true);
      else setLoading(true);
      try {
        const data = await dashboardApi.overview({ range, scope, signal: controller.signal });
        if (data) {
          setOverview(data);
          setError(null);
          if (data.scope && data.scope !== scope) setScope(data.scope);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to load dashboard");
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [isAuthenticated, range, scope] // eslint-disable-line
  );

  useEffect(() => {
    loadDashboard();
    return () => abortRef.current?.abort();
  }, [loadDashboard]);

  useEffect(() => {
    let debounceTimer;
    const refresh = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => loadDashboard({ silent: true }), 500);
    };
    const u1 = subscribeCrmQueue("/user/queue/reminders", refresh);
    const u2 = subscribeCrmQueue("/user/queue/disposition", refresh);
    const u3 = subscribeCrmQueue("/user/queue/notifications", refresh);
    window.addEventListener("smoothsales:lead-updated", refresh);
    return () => { clearTimeout(debounceTimer); u1(); u2(); u3(); window.removeEventListener("smoothsales:lead-updated", refresh); };
  }, [loadDashboard]);

  const kpis = overview?.kpis || null;
  const workspaceLabel = overview?.workspaceName || user?.companyName || user?.tenantName || "Dashboard";
  const canSwitchToTeam = overview?.canSwitchToTeam !== false;
  const effectiveScope = overview?.scope || scope;
  const rangeLabel = TIMEFRAMES.find((t) => t.id === range)?.label || "7D";
  const leadTrend = periodTrendText(kpis?.newLeadsInRange, kpis?.previousLeadsInRange, rangeLabel);
  const overdueCount = Number(kpis?.overdueFollowups ?? 0);
  const dueTodayCount = Number(kpis?.dueTodayFollowups ?? 0);
  const completedTodayCount = Number(kpis?.completedFollowupsToday ?? 0);
  const callsInRange = Number(kpis?.callsInRange ?? 0);
  const connectRate = Number(kpis?.connectRate ?? 0);
  const avgTalkText = formatDurationCompact(kpis?.avgTalkSecondsInRange ?? 0);
  const waReplied = Number(kpis?.waRepliedInRange ?? 0);
  const generatedLabel = overview?.generatedAt ? format(new Date(overview.generatedAt), "hh:mm a") : null;

  // Backend returns `sources` (List<SourceItem>); support legacy aliases defensively
  const leadSources = overview?.sources || overview?.leadSources || overview?.leadSourceBreakdown || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        subtitle={`${workspaceLabel}${generatedLabel ? ` · Synced ${generatedLabel}` : ""}`}
        className="mb-1"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Timeframe */}
            <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 text-xs" role="group">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setRange(tf.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md font-medium transition-colors",
                    range === tf.id ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Scope */}
            {canSwitchToTeam && (
              <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 text-xs" role="group">
                {[{ id: "team", label: "Team" }, { id: "my", label: "My" }].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-md font-medium transition-colors",
                      effectiveScope === opt.id ? "bg-accent text-accent-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <Button type="button" variant="outline" size="sm" onClick={() => loadDashboard({ silent: true })} disabled={refreshing} className="h-8 w-8 p-0" title="Refresh">
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </Button>

            <Button type="button" size="sm" onClick={() => setAddLeadOpen(true)} className="h-8 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Add Lead
            </Button>
          </div>
        }
      />

      {error && !overview && (
        <Card className="p-4 border border-destructive/30 bg-destructive/5 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" onClick={() => loadDashboard()} className="h-8 text-xs gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </Card>
      )}

      {/* ── Band 1: 4 KPI Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Active Pipeline Leads"
          value={loading && !kpis ? "—" : String(kpis?.totalLeads ?? 0)}
          badgeText={kpis?.unassignedLeads ? `${kpis.unassignedLeads} unassigned` : null}
          deltaText={loading && !kpis ? "Loading..." : leadTrend.text}
          deltaTone={leadTrend.tone}
          icon={Users}
          tone="primary"
          href="/leads/active"
        />
        <StatCard
          label="Open Deal Pipeline"
          value={loading && !kpis ? "—" : formatINRCompact(kpis?.openPipelineValue)}
          badgeText={kpis?.wonDealValueInRange ? `Won ${formatINRCompact(kpis.wonDealValueInRange)}` : null}
          deltaText={loading && !kpis ? "Loading..." : `${kpis?.openDealsCount ?? 0} open · ${kpis?.dealWinRate ?? 0}% win rate`}
          deltaTone={Number(kpis?.wonDealValueInRange ?? 0) > 0 ? "up" : "neutral"}
          icon={IndianRupee}
          tone="success"
          href="/deals"
        />
        <StatCard
          label={`Calls & WhatsApp (${rangeLabel})`}
          value={loading && !kpis ? "—" : `${connectRate}%`}
          badgeText={callsInRange > 0 ? `${kpis?.connectedCallsInRange ?? 0}/${callsInRange} calls` : null}
          deltaText={loading && !kpis ? "Loading..." : `Avg ${avgTalkText} talk · ${waReplied} WA replies`}
          deltaTone={connectRate >= 45 ? "up" : "neutral"}
          icon={PhoneCall}
          tone="info"
          href="/leads/worked"
        />
        <StatCard
          label="Follow-up SLA"
          value={loading && !kpis ? "—" : String(overdueCount + dueTodayCount)}
          badgeText={overdueCount > 0 ? `${overdueCount} overdue` : "On track"}
          deltaText={loading && !kpis ? "Loading..." : `${dueTodayCount} due today · ${completedTodayCount} done`}
          deltaTone={overdueCount > 0 ? "down" : "up"}
          icon={CalendarClock}
          tone={overdueCount > 0 ? "destructive" : "success"}
          href={overdueCount > 0 ? "/activities?bucket=overdue" : "/activities?bucket=today"}
        />
      </div>

      {/* ── Band 2: Velocity Chart + Pipeline Funnel ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <ChartPanel series={overview?.velocitySeries || []} range={range} loading={loading && !overview} />
        </div>
        <div className="lg:col-span-5">
          <PipelineFunnelCard
            leadFunnel={overview?.leadFunnel || []}
            dealPipeline={overview?.dealPipeline || []}
            kpis={kpis}
            loading={loading && !overview}
          />
        </div>
      </div>

      {/* ── Band 3: Follow-up Queue + Top/Bottom Performers ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <TatViolationsWidget scope={effectiveScope} onActionComplete={() => loadDashboard({ silent: true })} />
        </div>
        <div className="lg:col-span-5">
          <PerformersCard leaderboard={overview?.leaderboard || []} loading={loading && !overview} />
        </div>
      </div>

      {/* ── Band 4: Lead Source Attribution + Daily Goal Tracker ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5">
          <LeadSourceCard leadSources={leadSources} loading={loading && !overview} />
        </div>
        <div className="lg:col-span-7">
          <GoalTrackerCard leaderboard={overview?.leaderboard || []} loading={loading && !overview} />
        </div>
      </div>

      {/* ── Band 5: Live Activity Stream (full width) ── */}
      <RecentActivityCard activities={overview?.recentActivities || []} loading={loading && !overview} />

      {/* ── Add Lead Modal ── */}
      <LeadFormDialog
        open={addLeadOpen}
        onOpenChange={setAddLeadOpen}
        onSubmit={async (values) => {
          const created = await customersApi.create(leadToCustomerRequest(values));
          if (created?.id && values.next_followup) {
            try {
              await followupsApi.create({
                customerId: created.id,
                title: `Follow-up: ${values.lead_name}`,
                dueAt: values.next_followup,
                type: "CALL",
                priority: "NORMAL",
              });
            } catch {}
          }
          setAddLeadOpen(false);
          toast.success(`${values.lead_name} added to pipeline`, {
            action: created?.id
              ? { label: "Open Lead", onClick: () => router.push(`/leads/active/${encodeLeadId(created.id)}`) }
              : undefined,
          });
          window.dispatchEvent(new Event("smoothsales:lead-updated"));
          loadDashboard({ silent: true });
        }}
      />
    </div>
  );
}
