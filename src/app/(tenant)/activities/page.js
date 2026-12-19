"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, formatDistanceToNowStrict, isPast } from "date-fns";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  Filter,
  LayoutList,
  ListChecks,
  MapPin,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { followupsApi } from "@/lib/api/followups";
import { usersApi, teamsApi } from "@/lib/api/users";
import { useCallOutcome } from "@/lib/call-outcome-context";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { subscribeCrmQueue } from "@/lib/realtime/crm-socket";
import { FollowupCalendarView } from "@/components/followups/followup-calendar-view";
import { FollowupDetailDrawer } from "@/components/followups/followup-detail-drawer";
import { FollowupFormDialog } from "@/components/followups/followup-form-dialog";
import { SnoozeMenu } from "@/components/followups/snooze-menu";
import {
  FOLLOWUP_TYPES,
  PRIORITY_META,
  TYPE_META,
  extractApiError,
} from "@/components/followups/followup-constants";

const BUCKETS = [
  { id: "all", label: "All Open", tone: "default" },
  { id: "overdue", label: "Overdue", countKey: "overdueCount", tone: "rose" },
  { id: "today", label: "Due Today", countKey: "dueTodayCount", tone: "amber" },
  { id: "tomorrow", label: "Tomorrow", countKey: "tomorrowCount", tone: "sky" },
  { id: "upcoming", label: "Upcoming", countKey: "upcomingCount", tone: "blue" },
  { id: "snoozed", label: "Snoozed", countKey: "snoozedCount", tone: "violet" },
  { id: "completed", label: "Completed Today", countKey: "completedCount", tone: "emerald" },
];

export default function ActivitiesFollowupsHubPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-muted-foreground">
          Loading Follow-ups Hub...
        </div>
      }
    >
      <ActivitiesFollowupsHubContent />
    </Suspense>
  );
}

function ActivitiesFollowupsHubContent() {
  const searchParams = useSearchParams();
  const initialBucket = searchParams?.get("bucket") || "all";

  const { openCallOutcomeDrawer } = useCallOutcome();

  const [bucket, setBucket] = useState(initialBucket);
  const [scope, setScope] = useState("team");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [staffFilter, setStaffFilter] = useState("ALL");
  const [teamFilter, setTeamFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [viewMode, setViewMode] = useState("list"); // list | agenda
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const [summary, setSummary] = useState({
    overdueCount: 0,
    dueTodayCount: 0,
    tomorrowCount: 0,
    upcomingCount: 0,
    snoozedCount: 0,
    completedCount: 0,
    page: 0,
    size: 25,
    totalElements: 0,
    totalPages: 0,
    timezone: "Asia/Kolkata",
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [teams, setTeams] = useState([]);

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkCancelOpen, setBulkCancelOpen] = useState(false);
  const [bulkReassignUserId, setBulkReassignUserId] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals / Drawers
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Sync bucket & deep-linked ?id= if navigated via notification or widget link
  useEffect(() => {
    const paramBucket = searchParams?.get("bucket");
    if (paramBucket && BUCKETS.some((b) => b.id === paramBucket)) {
      setBucket(paramBucket);
      setPage(0);
    }
    const paramId = searchParams?.get("id");
    if (paramId) {
      setDetailId(paramId);
      setDetailOpen(true);
    }
  }, [searchParams]);

  // Debounce search input cleanly
  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput]);

  // Load assignable staff and teams once
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      usersApi.assignable(),
      teamsApi.list(),
    ]).then(([usersRes, teamsRes]) => {
      if (!active) return;
      if (usersRes.status === "fulfilled") {
        const u = usersRes.value;
        setAssignableUsers(Array.isArray(u) ? u : u?.items || u?.content || []);
      }
      if (teamsRes.status === "fulfilled") {
        const t = teamsRes.value;
        setTeams(Array.isArray(t) ? t : t?.items || t?.content || []);
      }
    });
    return () => { active = false; };
  }, []);

  const loadFollowups = useCallback(async () => {
    setLoading(true);
    try {
      const data = await followupsApi.list({
        bucket,
        scope,
        type: typeFilter,
        priority: priorityFilter === "ALL" ? "" : priorityFilter,
        assignedUserId: staffFilter === "ALL" ? undefined : staffFilter,
        teamId: teamFilter === "ALL" ? undefined : teamFilter,
        from: dateFrom || undefined,
        to: dateTo || undefined,
        search: debouncedSearch,
        page: viewMode === "agenda" ? 0 : page,
        size: viewMode === "agenda" ? 100 : pageSize,
      });
      setSummary((prev) => ({ ...prev, ...data, items: data?.items || [] }));
      setSelectedIds([]);
    } catch (err) {
      toast.error(extractApiError(err, "Could not load follow-ups"));
    } finally {
      setLoading(false);
    }
  }, [bucket, scope, typeFilter, priorityFilter, staffFilter, teamFilter, dateFrom, dateTo, debouncedSearch, page, viewMode]);

  useEffect(() => {
    loadFollowups();
  }, [loadFollowups]);

  // Real-time refresh on follow-up / disposition WebSocket events
  useEffect(() => {
    const u1 = subscribeCrmQueue("/user/queue/reminders", loadFollowups);
    const u2 = subscribeCrmQueue("/user/queue/disposition", loadFollowups);
    return () => {
      u1();
      u2();
    };
  }, [loadFollowups]);

  const items = summary.items || [];
  const allOnPageSelected = items.length > 0 && selectedIds.length === items.length;

  const toggleSelectAll = () => {
    setSelectedIds(allOnPageSelected ? [] : items.map((i) => i.id));
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleQuickComplete = async (item) => {
    if (Number(item.checklistTotal || 0) > Number(item.checklistCompleted || 0)) {
      setDetailId(item.id);
      setDetailOpen(true);
      toast.info("Open subtasks remaining — review checklist in details drawer");
      return;
    }
    try {
      const res = await followupsApi.complete(item.id, { force: false });
      if (res?.nextOccurrenceId && res?.nextOccurrenceDueAt) {
        toast.success(
          `Completed! Next recurring follow-up on ${format(
            new Date(res.nextOccurrenceDueAt),
            "dd MMM, hh:mm a"
          )}`
        );
      } else {
        toast.success("Follow-up completed");
      }
      loadFollowups();
    } catch (err) {
      toast.error(extractApiError(err, "Could not complete follow-up"));
    }
  };

  const handleSnooze = async (id, payload) => {
    try {
      await followupsApi.snooze(id, payload);
      toast.success("Follow-up snoozed");
      loadFollowups();
      return true;
    } catch (err) {
      toast.error(extractApiError(err, "Could not snooze follow-up"));
      return false;
    }
  };

  const handleBulkAction = async (action, extra = {}) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await followupsApi.bulk({
        ids: selectedIds,
        action,
        force: true,
        ...extra,
      });
      toast.success(
        `${res?.processed || selectedIds.length} follow-up(s) updated` +
          (res?.failed > 0 ? ` (${res.failed} failed)` : "")
      );
      setBulkCancelOpen(false);
      loadFollowups();
    } catch (err) {
      toast.error(extractApiError(err, "Bulk action failed"));
    } finally {
      setBulkReassignUserId("");
      setBulkBusy(false);
    }
  };

  const handleOpenCallOutcome = (item) => {
    if (!item?.customerId) return;
    openCallOutcomeDrawer({
      lead: {
        id: item.customerId,
        lead_name: item.customerName || "Lead",
        mobile_number: item.customerPhone || "",
        lead_stage: item.customerStage || "New Lead",
      },
      onSaved: () => {
        loadFollowups();
      },
    });
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const openDetailDrawer = (item) => {
    setDetailId(item.id);
    setDetailOpen(true);
  };

  return (
    <div className="space-y-2 pb-6">
      <PageHeader
        title="Follow-ups Hub"
        subtitle={`Queue & agenda (${summary.timezone || "Asia/Kolkata"}) · Prioritized callbacks, visits, and recurring cadences.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
              role="group"
              aria-label="Layout view"
            >
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "list"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "agenda"}
                onClick={() => setViewMode("agenda")}
                className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "agenda"
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                Agenda
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadFollowups}
              className="h-8 text-xs gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button type="button" size="sm" onClick={openCreateModal} className="h-8 text-xs gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Schedule Follow-up
            </Button>
          </div>
        }
      />

      {/* Bucket Queue Cards */}
      <div className="grid grid-cols-4 sm:grid-cols-4 xl:grid-cols-7 gap-1">
        {BUCKETS.map((b) => {
          const isActive = bucket === b.id;
          const count =
            b.countKey != null
              ? Number(summary[b.countKey] || 0)
              : Number(summary.overdueCount || 0) +
                Number(summary.dueTodayCount || 0) +
                Number(summary.upcomingCount || 0);

          const accentRing =
            b.tone === "rose" && count > 0
              ? "border-rose-500/40"
              : b.tone === "amber" && count > 0
              ? "border-amber-500/40"
              : "";

          return (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBucket(b.id);
                setPage(0);
              }}
              aria-pressed={isActive}
              className={`rounded-lg border px-2 py-1.5 text-left transition-all cursor-pointer ${
                isActive
                  ? "border-primary bg-primary/[0.06] ring-1 ring-primary/30"
                  : `border-border bg-card hover:bg-muted/40 ${accentRing}`
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-muted-foreground truncate">
                  {b.label}
                </span>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    b.tone === "rose" && count > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : b.tone === "amber" && count > 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-foreground"
                  }`}
                >
                  {count}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <Card className="p-2">
        <div className="flex flex-col gap-2">
          {/* Row 1: Search + View Scope */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search follow-up title, notes, lead name, phone..."
                className="h-8 pl-8 pr-8 text-xs"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={scope}
                onValueChange={(v) => { setScope(v); setPage(0); }}
              >
                <SelectTrigger className="h-8 flex-1 sm:flex-none sm:w-36 min-w-[115px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="team" className="text-xs">Team Queue</SelectItem>
                  <SelectItem value="my" className="text-xs">My Follow-ups</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(v) => { setTypeFilter(v); setPage(0); }}
              >
                <SelectTrigger className="h-8 flex-1 sm:flex-none sm:w-36 min-w-[115px] text-xs">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">All Types</SelectItem>
                  {FOLLOWUP_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="text-xs">
                      {TYPE_META[t]?.label || t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={priorityFilter}
                onValueChange={(v) => { setPriorityFilter(v); setPage(0); }}
              >
                <SelectTrigger className="h-8 flex-1 sm:flex-none sm:w-36 min-w-[115px] text-xs">
                  <SelectValue placeholder="All Priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">All Priorities</SelectItem>
                  {Object.entries(PRIORITY_META).map(([key, meta]) => (
                    <SelectItem key={key} value={key} className="text-xs">
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 2: Advanced Filters — Staff, Team, Date Range */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground shrink-0">
              <Filter className="h-3 w-3" />
              Advanced:
            </div>

            {/* Staff Filter */}
            {assignableUsers.length > 0 && (
              <Select
                value={staffFilter}
                onValueChange={(v) => { setStaffFilter(v); setPage(0); }}
              >
                <SelectTrigger className="h-8 w-40 text-xs">
                  <SelectValue placeholder="All Staff" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">All Staff</SelectItem>
                  {assignableUsers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                      {u.fullName || u.name || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Team/Office Filter */}
            {teams.length > 0 && (
              <Select
                value={teamFilter}
                onValueChange={(v) => { setTeamFilter(v); setPage(0); }}
              >
                <SelectTrigger className="h-8 w-40 text-xs">
                  <SelectValue placeholder="All Teams" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">All Teams</SelectItem>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)} className="text-xs">
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Date From */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground shrink-0">From:</span>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(0); }}
                className="h-8 w-36 text-xs"
              />
            </div>

            {/* Date To */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground shrink-0">To:</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(0); }}
                className="h-8 w-36 text-xs"
              />
            </div>

            {/* Clear Advanced Filters */}
            {(staffFilter !== "ALL" || teamFilter !== "ALL" || dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setStaffFilter("ALL");
                  setTeamFilter("ALL");
                  setDateFrom("");
                  setDateTo("");
                  setPage(0);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 font-medium"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <Card className="border-primary/40 bg-primary/[0.04] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-medium">
            <Checkbox checked={allOnPageSelected} onCheckedChange={toggleSelectAll} />
            <span>{selectedIds.length} selected</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="h-6 px-2 text-[11px]"
            >
              Clear
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={bulkBusy}
              onClick={() => handleBulkAction("COMPLETE")}
              className="h-7 px-2.5 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkBusy}
              onClick={() => handleBulkAction("SNOOZE", { snoozeMinutes: 60 })}
              className="h-7 px-2.5 text-xs"
            >
              Snooze +1h
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={bulkBusy}
              onClick={() => handleBulkAction("SNOOZE", { snoozeMinutes: 1440 })}
              className="h-7 px-2.5 text-xs"
            >
              Snooze +1d
            </Button>

            {assignableUsers.length > 0 && (
              <Select
                value={bulkReassignUserId}
                onValueChange={(userId) => {
                  setBulkReassignUserId(userId);
                  handleBulkAction("REASSIGN", { assignedUserId: userId });
                }}
              >
                <SelectTrigger className="h-7 w-40 text-xs bg-background">
                  <UserCheck className="h-3 w-3 mr-1" />
                  <SelectValue placeholder="Reassign..." />
                </SelectTrigger>
                <SelectContent>
                  {assignableUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id} className="text-xs">
                      {u.fullName || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={bulkBusy}
              onClick={() => setBulkCancelOpen(true)}
              className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 gap-1"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {/* List OR Agenda View */}
      {viewMode === "agenda" ? (
        <div className="space-y-3">
          {summary.totalElements > items.length && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <span>
                Showing top {items.length} of {summary.totalElements} matching follow-ups in agenda view.
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-7 px-2.5 text-xs"
              >
                Switch to List View
              </Button>
            </div>
          )}
          <FollowupCalendarView
            items={items}
            onOpenDetail={openDetailDrawer}
            onComplete={handleQuickComplete}
            onSnooze={handleSnooze}
          />
        </div>
      ) : (
        <Card className="overflow-hidden">
          {items.length > 0 && (
            <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <Checkbox checked={allOnPageSelected} onCheckedChange={toggleSelectAll} />
                <span>Select all on page ({items.length})</span>
              </label>
              <span>Total matching: {summary.totalElements || items.length}</span>
            </div>
          )}

          {loading && items.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Loading follow-up queue...
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <CalendarClock className="h-9 w-9 mx-auto text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">No follow-ups in this bucket</p>
              <p className="text-xs text-muted-foreground">
                Try another bucket, clear search filters, or schedule a new follow-up.
              </p>
              <Button type="button" size="sm" onClick={openCreateModal} className="mt-1 gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Schedule Follow-up
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((item) => {
                const typeMeta = TYPE_META[item.type] || TYPE_META.FOLLOW_UP;
                const TypeIcon = typeMeta.icon;
                const priorityMeta = PRIORITY_META[item.priority] || PRIORITY_META.NORMAL;
                const due = item.dueAt ? new Date(item.dueAt) : null;
                const closed = item.status === "COMPLETED" || item.status === "CANCELLED";
                const overdue = Boolean(due && !closed && isPast(due));
                const checked = selectedIds.includes(item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/25 ${
                      checked ? "bg-primary/[0.03]" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleSelectRow(item.id)}
                        className="mt-1"
                        aria-label={`Select ${item.title}`}
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className={`text-[10px] gap-1 ${typeMeta.badgeClass}`}>
                            <TypeIcon className="h-3 w-3" />
                            {typeMeta.label}
                          </Badge>
                          <Badge variant="outline" className={`text-[10px] ${priorityMeta.badgeClass}`}>
                            {priorityMeta.label}
                          </Badge>
                          {overdue && (
                            <Badge variant="destructive" className="text-[10px]">
                              Overdue
                            </Badge>
                          )}
                          {item.status === "SNOOZED" && !overdue && (
                            <Badge variant="secondary" className="text-[10px]">
                              Snoozed
                            </Badge>
                          )}
                          {item.repeatType && item.repeatType !== "NONE" && (
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <Repeat className="h-2.5 w-2.5" />
                              {item.repeatType}
                            </Badge>
                          )}
                          {item.checklistTotal > 0 && (
                            <Badge variant="secondary" className="text-[10px] gap-1">
                              <ListChecks className="h-2.5 w-2.5" />
                              {item.checklistCompleted || 0}/{item.checklistTotal}
                            </Badge>
                          )}
                          {item.commentCount > 0 && (
                            <Badge variant="outline" className="text-[10px] gap-1">
                              <MessageSquare className="h-2.5 w-2.5" />
                              {item.commentCount}
                            </Badge>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => openDetailDrawer(item)}
                          className="text-left text-sm font-semibold text-foreground hover:text-primary transition-colors block truncate w-full"
                        >
                          {item.title}
                        </button>

                        {item.notes && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{item.notes}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                          {due && (
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                overdue ? "text-rose-600 dark:text-rose-400" : "text-foreground/80"
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {format(due, "dd MMM yyyy, hh:mm a")} (
                              {formatDistanceToNowStrict(due, { addSuffix: true })})
                            </span>
                          )}
                          {item.customerId && (
                            <Link
                              href={`/leads/active/${encodeLeadId(item.customerId)}`}
                              className="font-semibold text-primary hover:underline"
                            >
                              {item.customerName || "Lead"}
                              {item.customerPhone ? ` · ${item.customerPhone}` : ""}
                            </Link>
                          )}
                          {item.userName && <span>Owner: {item.userName}</span>}
                          {item.location && (
                            <span className="inline-flex items-center gap-1 truncate max-w-48">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {item.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Cluster */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-7 lg:pl-0">
                      {item.customerId && item.customerPhone && !closed && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenCallOutcome(item)}
                            className="h-7 px-2 text-[11px] gap-1"
                            title="Log call & disposition"
                          >
                            <PhoneCall className="h-3 w-3" />
                            Call
                          </Button>
                          <Button variant="outline" size="sm" asChild className="h-7 px-2 text-[11px] gap-1">
                            <Link href="/whatsapp" title="Open WhatsApp inbox">
                              <MessageCircle className="h-3 w-3" />
                              WA
                            </Link>
                          </Button>
                        </>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => openDetailDrawer(item)}
                        className="h-7 px-2 text-[11px] gap-1"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </Button>

                      {!closed && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => openEditModal(item)}
                            className="h-7 px-2 text-[11px]"
                            aria-label="Edit follow-up"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <SnoozeMenu onSnooze={(payload) => handleSnooze(item.id, payload)} />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleQuickComplete(item)}
                            className="h-7 px-2.5 text-[11px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Done
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {summary.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2.5 text-xs">
              <span className="text-muted-foreground">
                Page {(summary.page || 0) + 1} of {summary.totalPages} ({summary.totalElements} items)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="h-7 px-2.5 text-xs gap-1"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page + 1 >= summary.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-7 px-2.5 text-xs gap-1"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <FollowupFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingItem={editingItem}
        assignableUsers={assignableUsers}
        onSaved={() => {
          loadFollowups();
        }}
      />

      <FollowupDetailDrawer
        followupId={detailId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        assignableUsers={assignableUsers}
        onEdit={(detail) => {
          setDetailOpen(false);
          openEditModal(detail);
        }}
        onChanged={loadFollowups}
        onLogCall={handleOpenCallOutcome}
        onSelectFollowup={(nextId) => {
          setDetailId(nextId);
          setDetailOpen(true);
        }}
      />

      <AlertDialog open={bulkCancelOpen} onOpenChange={setBulkCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel {selectedIds.length} follow-up(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancelled follow-ups are removed from open queues and each affected lead&apos;s next follow-up date recalculates automatically.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => handleBulkAction("CANCEL")}
            >
              Cancel Selected
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
