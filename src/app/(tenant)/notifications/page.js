"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNowStrict, subDays, startOfDay, endOfDay } from "date-fns";
import {
  AlertTriangle, Bell, CalendarClock, Check, CheckCheck, ChevronLeft,
  ChevronRight, Clock, Filter, MessageCircle, PhoneCall, RefreshCw,
  Search, SlidersHorizontal, Sparkles, Trash2, UserPlus, X, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { notificationsApi } from "@/lib/api/notifications";
import { subscribeCrmQueue } from "@/lib/realtime/crm-socket";
import { extractApiError } from "@/components/followups/followup-constants";
import { cn } from "@/lib/utils";

// ── Constants ────────────────────────────────────────────────────────────────

const TYPE_TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "overdue", label: "Overdue" },
  { id: "followup", label: "Follow-ups" },
  { id: "lead", label: "Leads" },
  { id: "call", label: "Calls" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "system", label: "System" },
];

const DATE_PRESETS = [
  { label: "Today", from: () => format(startOfDay(new Date()), "yyyy-MM-dd"), to: () => format(endOfDay(new Date()), "yyyy-MM-dd") },
  { label: "Yesterday", from: () => format(startOfDay(subDays(new Date(), 1)), "yyyy-MM-dd"), to: () => format(endOfDay(subDays(new Date(), 1)), "yyyy-MM-dd") },
  { label: "Last 7 days", from: () => format(subDays(new Date(), 7), "yyyy-MM-dd"), to: () => format(new Date(), "yyyy-MM-dd") },
  { label: "Last 30 days", from: () => format(subDays(new Date(), 30), "yyyy-MM-dd"), to: () => format(new Date(), "yyyy-MM-dd") },
];

const PAGE_SIZES = [20, 50, 100];

function getNotificationMeta(type = "") {
  const t = String(type).toLowerCase();
  if (t.includes("overdue"))
    return { icon: AlertTriangle, color: "bg-destructive/10 text-destructive", badge: "bg-destructive/10 text-destructive border-destructive/30", label: "Overdue", href: "/activities?bucket=overdue" };
  if (t.includes("followup") || t.includes("reminder"))
    return { icon: CalendarClock, color: "bg-info/10 text-info", badge: "bg-info/10 text-info border-info/30", label: "Follow-up", href: "/activities" };
  if (t.includes("lead_created") || t.includes("lead_assigned"))
    return { icon: UserPlus, color: "bg-success/10 text-success", badge: "bg-success/10 text-success border-success/30", label: "Lead", href: "/leads/active" };
  if (t.includes("lead"))
    return { icon: UserPlus, color: "bg-success/10 text-success", badge: "bg-success/10 text-success border-success/30", label: "Lead", href: "/leads/active" };
  if (t.includes("call"))
    return { icon: PhoneCall, color: "bg-primary/10 text-primary", badge: "bg-primary/10 text-primary border-primary/30", label: "Call", href: "/leads/worked" };
  if (t.includes("whatsapp"))
    return { icon: MessageCircle, color: "bg-success/10 text-success", badge: "bg-success/10 text-success border-success/30", label: "WhatsApp", href: "/whatsapp/chat" };
  return { icon: Bell, color: "bg-muted text-muted-foreground", badge: "bg-muted text-muted-foreground border-border", label: "System", href: "/dashboard" };
}

function matchesTab(n, tab) {
  const t = String(n.type || "").toLowerCase();
  const isRead = Boolean(n.read || n.isRead);
  if (tab === "unread") return !isRead;
  if (tab === "overdue") return t.includes("overdue");
  if (tab === "followup") return t.includes("followup") || t.includes("reminder");
  if (tab === "lead") return t.includes("lead");
  if (tab === "call") return t.includes("call");
  if (tab === "whatsapp") return t.includes("whatsapp");
  if (tab === "system") return !t.includes("overdue") && !t.includes("followup") && !t.includes("reminder") && !t.includes("lead") && !t.includes("call") && !t.includes("whatsapp");
  return true;
}

// ── KPI Strip ────────────────────────────────────────────────────────────────

function KpiStrip({ notifications, loading }) {
  const total = notifications.length;
  const unread = notifications.filter((n) => !n.read && !n.isRead).length;
  const overdue = notifications.filter((n) => String(n.type || "").toLowerCase().includes("overdue")).length;
  const followups = notifications.filter((n) => { const t = String(n.type || "").toLowerCase(); return t.includes("followup") || t.includes("reminder"); }).length;

  const items = [
    { label: "Total", value: total, color: "text-foreground" },
    { label: "Unread", value: unread, color: "text-primary" },
    { label: "Overdue", value: overdue, color: "text-destructive" },
    { label: "Follow-ups", value: followups, color: "text-info" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item) => (
        <Card key={item.label} className="p-4 bg-card border border-border shadow-none rounded-xl">
          <div className="text-xs text-muted-foreground font-medium">{item.label}</div>
          <div className={cn("text-2xl font-bold tabular-nums mt-1", loading ? "text-muted-foreground" : item.color)}>
            {loading ? "—" : item.value}
          </div>
        </Card>
      ))}
    </div>
  );
}

// ── Skeleton Row ─────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <div className="flex items-start gap-3 p-4 animate-pulse">
      <div className="h-9 w-9 rounded-lg bg-muted/50 shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-48 rounded bg-muted/50" />
        <div className="h-3 w-72 rounded bg-muted/40" />
        <div className="h-3 w-24 rounded bg-muted/30" />
      </div>
      <div className="h-7 w-20 rounded-md bg-muted/40 shrink-0" />
    </div>
  );
}

// ── Notification Row ──────────────────────────────────────────────────────────

function NotificationRow({ n, selected, onSelect, onMarkRead, onDelete }) {
  const isRead = Boolean(n.read || n.isRead);
  const meta = getNotificationMeta(n.type);
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors group",
        !isRead && "bg-primary/[0.025]",
        selected && "bg-accent/30"
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        {/* Checkbox */}
        <button
          type="button"
          onClick={() => onSelect(n.id)}
          className={cn(
            "mt-0.5 h-4 w-4 rounded border shrink-0 flex items-center justify-center transition-colors",
            selected ? "bg-primary border-primary" : "border-border hover:border-primary"
          )}
          aria-label="Select notification"
        >
          {selected && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
        </button>

        {/* Icon */}
        <span className={cn("mt-0.5 h-9 w-9 rounded-lg flex items-center justify-center shrink-0", meta.color)}>
          <Icon className="h-4 w-4" />
        </span>

        {/* Content */}
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{n.title}</span>
            <Badge variant="outline" className={cn("text-[10px] h-4 px-1.5", meta.badge)}>
              {meta.label}
            </Badge>
            {!isRead && <span className="h-2 w-2 rounded-full bg-primary shrink-0" />}
          </div>
          {n.body && <p className="text-xs text-muted-foreground line-clamp-2">{n.body}</p>}
          <p className="text-[11px] text-muted-foreground/70 flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {n.createdAt ? formatDistanceToNowStrict(new Date(n.createdAt), { addSuffix: true }) : "Just now"}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center pl-7 sm:pl-0">
        <Button variant="ghost" size="sm" asChild className="h-7 px-2.5 text-xs">
          <Link href={meta.href}>Open</Link>
        </Button>
        {!isRead && (
          <Button type="button" variant="outline" size="sm" onClick={() => onMarkRead(n.id)} className="h-7 px-2 text-xs gap-1" title="Mark as read">
            <Check className="h-3 w-3" />
            <span className="hidden sm:inline">Read</span>
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(n.id)} className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive" title="Delete">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(0);
  const [selected, setSelected] = useState(new Set());
  const [busyAll, setBusyAll] = useState(false);
  const searchRef = useRef(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const page = await notificationsApi.list({ page: 0, size: 200 });
      setNotifications(page?.items || page?.content || []);
    } catch (err) {
      toast.error(extractApiError(err, "Could not load notifications"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const unsub = subscribeCrmQueue("/user/queue/notifications", (payload) => {
      if (payload?.id) {
        setNotifications((prev) => prev.some((n) => n.id === payload.id) ? prev : [payload, ...prev]);
      } else {
        load({ silent: true });
      }
    });
    return unsub;
  }, [load]);

  // Reset page when filters change
  useEffect(() => { setCurrentPage(0); setSelected(new Set()); }, [tab, search, dateFrom, dateTo]);

  const markRead = async (id) => {
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true, isRead: true } : n));
    try { await notificationsApi.markRead(id); }
    catch (err) { toast.error(extractApiError(err, "Failed")); load({ silent: true }); }
  };

  const markAllRead = async () => {
    setBusyAll(true);
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(extractApiError(err, "Could not mark all as read"));
    } finally { setBusyAll(false); }
  };

  const deleteOne = (id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setSelected((prev) => { const s = new Set(prev); s.delete(id); return s; });
  };

  const deleteSelected = () => {
    setNotifications((prev) => prev.filter((n) => !selected.has(n.id)));
    setSelected(new Set());
    toast.success(`${selected.size} notification${selected.size > 1 ? "s" : ""} removed`);
  };

  const markSelectedRead = async () => {
    const ids = [...selected];
    setNotifications((prev) => prev.map((n) => selected.has(n.id) ? { ...n, read: true, isRead: true } : n));
    setSelected(new Set());
    await Promise.allSettled(ids.map((id) => notificationsApi.markRead(id)));
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === paginated.length) { setSelected(new Set()); }
    else { setSelected(new Set(paginated.map((n) => n.id))); }
  };

  const applyDatePreset = (preset) => {
    setDateFrom(preset.from());
    setDateTo(preset.to());
  };

  const clearFilters = () => { setSearch(""); setDateFrom(""); setDateTo(""); setTab("all"); };

  // ── Filtering ──────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (!matchesTab(n, tab)) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!String(n.title || "").toLowerCase().includes(q) && !String(n.body || "").toLowerCase().includes(q)) return false;
      }
      if (dateFrom && n.createdAt) {
        if (new Date(n.createdAt) < new Date(dateFrom + "T00:00:00")) return false;
      }
      if (dateTo && n.createdAt) {
        if (new Date(n.createdAt) > new Date(dateTo + "T23:59:59.999")) return false;
      }
      return true;
    });
  }, [notifications, tab, search, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages - 1);
  const paginated = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read && !n.isRead).length, [notifications]);
  const activeFilterCount = [search, dateFrom, dateTo].filter(Boolean).length + (tab !== "all" ? 1 : 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        subtitle="Real-time follow-up alerts, SLA escalations, and lead activity"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => load({ silent: true })} disabled={refreshing} className="h-8 w-8 p-0" title="Refresh">
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            </Button>
            <Button
              variant="outline" size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className={cn("h-8 text-xs gap-1.5", showFilters && "border-primary text-primary")}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px] ml-0.5">{activeFilterCount}</Badge>
              )}
            </Button>
            <Button
              size="sm" variant="secondary"
              disabled={busyAll || unreadCount === 0}
              onClick={markAllRead}
              className="h-8 text-xs gap-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
              {unreadCount > 0 && <Badge variant="outline" className="h-4 px-1 text-[10px]">{unreadCount}</Badge>}
            </Button>
          </div>
        }
      />

      {/* KPI Strip */}
      <KpiStrip notifications={notifications} loading={loading} />

      {/* Advanced Filters Panel */}
      {showFilters && (
        <Card className="p-4 border border-border rounded-xl space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or message..."
                className="pl-8 h-8 text-xs"
              />
              {search && (
                <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Date From */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground whitespace-nowrap">From</span>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 text-xs w-36" />
            </div>

            {/* Date To */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground whitespace-nowrap">To</span>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 text-xs w-36" />
            </div>

            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs gap-1 text-muted-foreground">
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
            )}
          </div>

          {/* Date Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">Quick:</span>
            {DATE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyDatePreset(p)}
                className="text-[11px] px-2 py-0.5 rounded-md border border-border hover:border-primary hover:text-primary transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Type Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {TYPE_TABS.map((t) => {
          const count = t.id === "unread" ? unreadCount : t.id === "all" ? notifications.length : notifications.filter((n) => matchesTab(n, t.id)).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium border transition-colors",
                tab === t.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
              )}
            >
              {t.label}
              {count > 0 && (
                <span className={cn("text-[10px] font-mono tabular-nums", tab === t.id ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bulk Actions Bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-accent/40 border border-border text-xs">
          <span className="font-medium text-foreground">{selected.size} selected</span>
          <Separator orientation="vertical" className="h-4" />
          <Button size="sm" variant="outline" onClick={markSelectedRead} className="h-7 text-xs gap-1">
            <Check className="h-3 w-3" /> Mark read
          </Button>
          <Button size="sm" variant="outline" onClick={deleteSelected} className="h-7 text-xs gap-1 text-destructive hover:text-destructive">
            <Trash2 className="h-3 w-3" /> Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} className="h-7 text-xs ml-auto">
            Cancel
          </Button>
        </div>
      )}

      {/* Notifications Feed */}
      <Card className="overflow-hidden border border-border rounded-xl shadow-none">
        {/* Table Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border bg-muted/20">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              className={cn(
                "h-4 w-4 rounded border shrink-0 flex items-center justify-center transition-colors",
                selected.size === paginated.length && paginated.length > 0
                  ? "bg-primary border-primary"
                  : "border-border hover:border-primary"
              )}
              aria-label="Select all"
            >
              {selected.size === paginated.length && paginated.length > 0 && (
                <Check className="h-2.5 w-2.5 text-primary-foreground" />
              )}
            </button>
            <span className="text-xs text-muted-foreground tabular-nums">
              {filtered.length} notification{filtered.length !== 1 ? "s" : ""}
              {activeFilterCount > 0 && " (filtered)"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Per page:</span>
            <div className="inline-flex items-center rounded-md border border-border bg-background p-0.5 text-xs">
              {PAGE_SIZES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setPageSize(s); setCurrentPage(0); }}
                  className={cn(
                    "px-2 py-0.5 rounded font-medium transition-colors",
                    pageSize === s ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border/70">
          {loading && notifications.length === 0 ? (
            Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
          ) : paginated.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Bell className="h-8 w-8 mx-auto text-muted-foreground/40" />
              <p className="text-sm font-medium text-foreground">No notifications found</p>
              <p className="text-xs text-muted-foreground">
                {activeFilterCount > 0 ? "Try adjusting your filters." : "Follow-up alerts and SLA escalations appear here in real time."}
              </p>
              {activeFilterCount > 0 && (
                <Button size="sm" variant="outline" onClick={clearFilters} className="h-7 text-xs mt-1">
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            paginated.map((n) => (
              <NotificationRow
                key={n.id}
                n={n}
                selected={selected.has(n.id)}
                onSelect={toggleSelect}
                onMarkRead={markRead}
                onDelete={deleteOne}
              />
            ))
          )}
        </div>

        {/* Pagination Footer */}
        {filtered.length > pageSize && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/10">
            <span className="text-xs text-muted-foreground tabular-nums">
              Showing {safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline" size="sm"
                onClick={() => setCurrentPage(0)}
                disabled={safePage === 0}
                className="h-7 w-7 p-0 text-xs"
                title="First page"
              >
                «
              </Button>
              <Button
                variant="outline" size="sm"
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                disabled={safePage === 0}
                className="h-7 w-7 p-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground px-2 tabular-nums">
                {safePage + 1} / {totalPages}
              </span>
              <Button
                variant="outline" size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={safePage >= totalPages - 1}
                className="h-7 w-7 p-0"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline" size="sm"
                onClick={() => setCurrentPage(totalPages - 1)}
                disabled={safePage >= totalPages - 1}
                className="h-7 w-7 p-0 text-xs"
                title="Last page"
              >
                »
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
