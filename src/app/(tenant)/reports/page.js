"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  BarChart3,
  FileSpreadsheet,
  LayoutGrid,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { reportsApi } from "@/lib/api/reports";
import { cn } from "@/lib/utils";
import { ReportsFilterBar } from "@/components/reports/reports-filter-bar";
import { ReportsKpiStrip } from "@/components/reports/reports-kpi-strip";
import { ReportsBreakdownCharts } from "@/components/reports/reports-breakdown-charts";
import { ReportsFunnelPanel } from "@/components/reports/reports-funnel-panel";
import { ReportsByDatePanel } from "@/components/reports/reports-by-date-panel";
import { ReportsTeamPanel } from "@/components/reports/reports-team-panel";
import { ReportsCustomMatrixPanel } from "@/components/reports/reports-custom-matrix-panel";
import { CallsDeepTab, ExportHistoryTab, WhatsAppDeepTab } from "@/components/reports/reports-deep-tabs";
import { downloadRowsAsCsv, exportAnalyticsWorkbook, fmtDur } from "@/components/reports/reports-formatters";

const DEFAULT_FILTERS_KEY = "smoothsales_reports_default_filters_v2";
const PINNED_MATRIX_KEY = "smoothsales_reports_pinned_matrix_v2";

const INITIAL_FILTERS = {
  preset: "30d",
  from: "",
  to: "",
  scope: "team",
  userIds: [],
  unassignedOnly: false,
  role: "ALL",
  status: "ALL",
  stages: [],
  products: [],
  sources: [],
  teamIds: [],
  qualifiedMode: "all",
  search: "",
  rules: [],
  granularity: "",
  customFieldKey: "",
  matrixRowField: "",
  matrixColField: "",
  matrixMeasure: "lead_count",
};

const ANCHOR_SECTIONS = [
  { id: "rep-kpis", label: "KPIs" },
  { id: "rep-breakdowns", label: "Stage & Source" },
  { id: "rep-funnel", label: "Funnel" },
  { id: "rep-by-date", label: "By Date" },
  { id: "rep-team", label: "By User & Live Follow-ups" },
  { id: "rep-matrix", label: "Custom Fields & Matrix" },
];

function readJsonStorage(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function ReportsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [hasSavedDefault, setHasSavedDefault] = useState(false);
  const [pinnedViews, setPinnedViews] = useState([]);
  const [hydratedPrefs, setHydratedPrefs] = useState(false);

  const [tab, setTab] = useState("executive");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(null);
  const abortRef = useRef(null);
  const hasDataRef = useRef(false);

  useEffect(() => {
    const saved = readJsonStorage(DEFAULT_FILTERS_KEY, null);
    if (saved && typeof saved === "object") {
      setFilters((prev) => ({ ...prev, ...saved }));
      setHasSavedDefault(true);
    }
    const pinned = readJsonStorage(PINNED_MATRIX_KEY, []);
    if (Array.isArray(pinned)) setPinnedViews(pinned);
    setHydratedPrefs(true);
  }, []);

  const loadAnalytics = useCallback(async (activeFilters, { silent = false } = {}) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (silent && hasDataRef.current) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const payload = {
        ...activeFilters,
        role: activeFilters.role === "ALL" ? null : activeFilters.role,
        status: activeFilters.status === "ALL" ? null : activeFilters.status,
        granularity: activeFilters.granularity || null,
        customFieldKey: activeFilters.customFieldKey || null,
        matrixRowField: activeFilters.matrixRowField || null,
        matrixColField: activeFilters.matrixColField || null,
      };
      const res = await reportsApi.analytics(payload, { signal: controller.signal });
      hasDataRef.current = Boolean(res);
      setData(res);
    } catch (err) {
      if (err?.name !== "AbortError") {
        setError(err?.message || "Could not load report analytics");
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!hydratedPrefs) return;
    loadAnalytics(filters, { silent: hasDataRef.current });
    return () => abortRef.current?.abort();
  }, [filters, hydratedPrefs, loadAnalytics]);

  const patchFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleArrayFilter = useCallback((key, value) => {
    setFilters((prev) => {
      const curr = prev[key] || [];
      const next = curr.includes(value) ? curr.filter((x) => x !== value) : [...curr, value];
      return { ...prev, [key]: next };
    });
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const saveDefaultFilters = useCallback(() => {
    try {
      localStorage.setItem(DEFAULT_FILTERS_KEY, JSON.stringify(filters));
      setHasSavedDefault(true);
      toast.success("Saved current filters as default report view");
    } catch {
      toast.error("Could not save default preferences in browser storage");
    }
  }, [filters]);

  const pinMatrixView = useCallback(() => {
    const dims = data?.filterOptions?.matrixDimensions || [];
    const rKey = filters.matrixRowField || data?.customFieldMatrix?.rowField || "source";
    const cKey = filters.matrixColField || data?.customFieldMatrix?.colField || "stage";
    const rLabel = dims.find((d) => d.key === rKey)?.label || rKey;
    const cLabel = dims.find((d) => d.key === cKey)?.label || cKey;
    const entry = {
      id: `${rKey}__${cKey}__${filters.matrixMeasure}`,
      label: `${rLabel} × ${cLabel} (${filters.matrixMeasure.replace(/_/g, " ")})`,
      matrixRowField: rKey,
      matrixColField: cKey,
      matrixMeasure: filters.matrixMeasure,
    };
    setPinnedViews((prev) => {
      const next = [entry, ...prev.filter((p) => p.id !== entry.id)].slice(0, 6);
      try {
        localStorage.setItem(PINNED_MATRIX_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    toast.success("Matrix view pinned");
  }, [data, filters.matrixRowField, filters.matrixColField, filters.matrixMeasure]);

  const removePinnedView = useCallback((id) => {
    setPinnedViews((prev) => {
      const next = prev.filter((p) => p.id !== id);
      try {
        localStorage.setItem(PINNED_MATRIX_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const exportExcel = () => {
    if (!data) return;
    exportAnalyticsWorkbook(data, "smoothsales_crm_report");
    toast.success("Excel workbook downloaded");
  };

  const exportFilteredCsv = () => {
    const users = data?.byUser || [];
    if (!users.length) {
      toast.info("No user rows to export for current filters");
      return;
    }
    downloadRowsAsCsv(
      `report_summary_${data?.meta?.fromDate || "all"}_to_${data?.meta?.toDate || "now"}`,
      ["User", "Role", "Total", "New", "Open", "Won", "Lost", "Win %", "Calls", "Connected", "Connect %", "Talk Time", "Avg Call"],
      users.map((u) => [
        u.name,
        u.role,
        u.totalLeads,
        u.newCount,
        u.openCount,
        u.wonCount,
        u.lostCount,
        `${u.winRatePct}%`,
        u.callsHandled,
        u.callsConnected,
        `${u.connectRatePct}%`,
        fmtDur(u.talkTimeSeconds),
        fmtDur(u.avgCallSeconds),
      ])
    );
    toast.success("Filtered scorecard CSV exported");
  };

  const exportServerCsv = async (opt) => {
    setExporting(opt.type);
    try {
      const serverRange = ["today", "7d", "30d", "90d"].includes(filters.preset) ? filters.preset : "30d";
      await reportsApi.exportCsv({
        type: opt.type,
        range: serverRange,
        name: `${opt.label.replace(" (Server CSV)", "")} - ${serverRange}`,
      });
      toast.success("Server CSV export downloaded");
    } catch (err) {
      toast.error(err?.message || "CSV export failed");
    } finally {
      setExporting(null);
    }
  };

  const meta = data?.meta;
  const currency = meta?.currency || "INR";

  return (
    <div className="space-y-2 pb-8">
      <PageHeader
        title="Reports & Analytics"
        subtitle={
          meta
            ? `${meta.workspaceName} · ${meta.fromDate} → ${meta.toDate} · ${meta.timezone}`
            : "Pipeline · Calling · Team scorecard · Custom-field analytics"
        }
        className="mb-1"
        actions={
          <div className="flex items-center gap-2">
            {refreshing && (
              <span className="text-[11px] text-muted-foreground animate-pulse">Refreshing…</span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadAnalytics(filters, { silent: true })}
              disabled={loading || refreshing}
              className="h-8 gap-1.5 text-xs"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
              Refresh
            </Button>
          </div>
        }
      />

      <ReportsFilterBar
        filters={filters}
        filterOptions={data?.filterOptions}
        meta={meta}
        onPatchFilters={patchFilters}
        onResetFilters={resetFilters}
        onSaveDefault={saveDefaultFilters}
        hasSavedDefault={hasSavedDefault}
        onExportExcel={exportExcel}
        onExportFilteredCsv={exportFilteredCsv}
        onExportServerCsv={exportServerCsv}
        exporting={exporting}
        loading={loading || !data}
      />

      {error && !data ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-foreground">Reports could not load</div>
            <div className="text-muted-foreground">{error}</div>
          </div>
          <Button size="sm" variant="outline" onClick={() => loadAnalytics(filters)}>
            Try again
          </Button>
        </div>
      ) : loading && !data ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading report data">
          {/* KPI rows skeleton */}
          <div className="space-y-3">
            <Skeleton className="h-4 w-40 rounded" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-[108px] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-4 w-44 rounded mt-1" />
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[100px] rounded-xl" />
              ))}
            </div>
          </div>
          {/* Charts skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-[380px] rounded-xl" />
            <Skeleton className="h-[380px] rounded-xl" />
          </div>
          {/* Funnel skeleton */}
          <Skeleton className="h-[300px] rounded-xl" />
          {/* By date skeleton */}
          <Skeleton className="h-[420px] rounded-xl" />
          {/* Team skeleton */}
          <div className="grid grid-cols-1 gap-4">
            <Skeleton className="h-[280px] rounded-xl" />
            <Skeleton className="h-[220px] rounded-xl" />
          </div>
        </div>
      ) : (
        <Tabs value={tab} onValueChange={setTab} className="space-y-5">
          <div className="sticky top-0 z-20 -mx-1 px-1 pt-0.5 pb-1 bg-background/95 backdrop-blur-sm border-b border-border/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList className="h-auto flex-wrap justify-start bg-muted/60">
                <TabsTrigger value="executive" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Executive
                </TabsTrigger>
                <TabsTrigger value="calls" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <PhoneCall className="h-3.5 w-3.5" />
                  Calls
                </TabsTrigger>
                <TabsTrigger value="whatsapp" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <MessageSquare className="h-3.5 w-3.5" />
                  WhatsApp
                </TabsTrigger>
                <TabsTrigger value="team" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Users className="h-3.5 w-3.5" />
                  Team &amp; Live
                </TabsTrigger>
                <TabsTrigger value="exports" className="gap-1.5 text-xs data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Exports
                </TabsTrigger>
              </TabsList>

              {tab === "executive" && (
                <nav aria-label="Jump to report section" className="hidden xl:flex items-center gap-0.5">
                  {ANCHOR_SECTIONS.map((s) => (
                    <a
                      key={s.id}
                      href={`#${s.id}`}
                      className="rounded-md px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      {s.label}
                    </a>
                  ))}
                </nav>
              )}
            </div>
          </div>

          <TabsContent value="executive" className="space-y-4 mt-0">
            <div id="rep-kpis" className="scroll-mt-16">
              <ReportsKpiStrip kpis={data?.kpis} currency={currency} />
            </div>

            <div id="rep-breakdowns" className="scroll-mt-16">
              <ReportsBreakdownCharts
                byStage={data?.byStage}
                byStatus={data?.byStatus}
                bySource={data?.bySource}
                byProduct={data?.byProduct}
                byDisposition={data?.byDisposition}
                byPriority={data?.byPriority}
                selectedStages={filters.stages}
                selectedSources={filters.sources}
                selectedProducts={filters.products}
                onToggleStage={(key) => toggleArrayFilter("stages", key)}
                onToggleSource={(key) => toggleArrayFilter("sources", key)}
                onToggleProduct={(key) => toggleArrayFilter("products", key)}
                currency={currency}
              />
            </div>

            <div id="rep-funnel" className="scroll-mt-16">
              <ReportsFunnelPanel funnel={data?.funnel} />
            </div>

            <div id="rep-by-date" className="scroll-mt-16">
              <ReportsByDatePanel
                byDate={data?.byDate}
                granularity={data?.meta?.granularity || "day"}
                onChangeGranularity={(g) => patchFilters({ granularity: g })}
                currency={currency}
              />
            </div>

            <div id="rep-team" className="scroll-mt-16">
              <ReportsTeamPanel
                byUser={data?.byUser}
                liveFollowups={data?.liveFollowups}
                currency={currency}
                selectedUserIds={filters.userIds}
                onFilterUser={(uid) => toggleArrayFilter("userIds", uid)}
              />
            </div>

            <div id="rep-matrix" className="scroll-mt-16">
              <ReportsCustomMatrixPanel
                customFieldBreakdown={data?.customFieldBreakdown}
                customFieldMatrix={data?.customFieldMatrix}
                dimensions={data?.filterOptions?.matrixDimensions || []}
                customFieldKey={filters.customFieldKey || data?.customFieldBreakdown?.fieldKey}
                matrixRowField={filters.matrixRowField || data?.customFieldMatrix?.rowField}
                matrixColField={filters.matrixColField || data?.customFieldMatrix?.colField}
                matrixMeasure={filters.matrixMeasure}
                pinnedViews={pinnedViews}
                onChangeCustomField={(customFieldKey) => patchFilters({ customFieldKey })}
                onChangeMatrix={(patch) => patchFilters(patch)}
                onPinView={pinMatrixView}
                onRemovePinnedView={removePinnedView}
                onApplyPinnedView={(pv) =>
                  patchFilters({
                    matrixRowField: pv.matrixRowField,
                    matrixColField: pv.matrixColField,
                    matrixMeasure: pv.matrixMeasure,
                  })
                }
                currency={currency}
              />
            </div>
          </TabsContent>

          <TabsContent value="calls" className="mt-0">
            <CallsDeepTab data={data} />
          </TabsContent>

          <TabsContent value="whatsapp" className="mt-0">
            <WhatsAppDeepTab data={data} />
          </TabsContent>

          <TabsContent value="team" className="mt-0">
            <ReportsTeamPanel
              byUser={data?.byUser}
              liveFollowups={data?.liveFollowups}
              currency={currency}
              selectedUserIds={filters.userIds}
              onFilterUser={(uid) => toggleArrayFilter("userIds", uid)}
            />
          </TabsContent>

          <TabsContent value="exports" className="mt-0">
            <ExportHistoryTab onGenerateServerCsv={exportServerCsv} exporting={exporting} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
