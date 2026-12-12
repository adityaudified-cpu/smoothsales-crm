"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, formatDistanceToNowStrict } from "date-fns";
import {
  Activity,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Filter,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  X,
  MessageCircle,
  Edit3,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, unwrapPage } from "@/lib/api/client";
import { usersApi, teamsApi } from "@/lib/api/users";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

// ─── API ──────────────────────────────────────────────────────
const activityLogApi = {
  list: ({ page = 0, size = 50, search, actorId, teamId, action, entityType, from, to, scope } = {}) =>
    apiRequest("/activity-log", {
      query: { page, size, search, actorId, teamId, action, entityType, from, to, scope },
    }).then(unwrapPage),
};

// ─── Constants ───────────────────────────────────────────────
const ACTION_TYPES = [
  { value: "ALL", label: "All Actions" },
  { value: "LEAD_CREATED", label: "Lead Created" },
  { value: "LEAD_UPDATED", label: "Lead Updated" },
  { value: "STAGE_CHANGED", label: "Stage Changed" },
  { value: "ASSIGNMENT_CHANGED", label: "Assignment Changed" },
  { value: "CALL_MADE", label: "Outbound Call" },
  { value: "CALL_RECEIVED", label: "Inbound Call" },
  { value: "CALL_MISSED", label: "Missed Call" },
  { value: "DISPOSITION_SUBMITTED", label: "Call Disposition" },
  { value: "REMINDER_SET", label: "Follow-up Set" },
  { value: "REMINDER_COMPLETED", label: "Follow-up Completed" },
  { value: "WHATSAPP_SENT", label: "WhatsApp Sent" },
  { value: "WHATSAPP_RECEIVED", label: "WhatsApp Received" },
  { value: "DOCUMENT_UPLOADED", label: "Document Uploaded" },
  { value: "NOTE_ADDED", label: "Note Added" },
  { value: "CONSENT_UPDATED", label: "Consent Updated" },
];

const ENTITY_TYPES = [
  { value: "ALL", label: "All Entities" },
  { value: "LEAD", label: "Leads" },
  { value: "CALL", label: "Calls" },
  { value: "FOLLOWUP", label: "Follow-ups" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "DOCUMENT", label: "Documents" },
];

const ACTION_META = {
  LEAD_CREATED:          { icon: Plus,          color: "bg-success/10 text-success",         label: "Created" },
  LEAD_UPDATED:          { icon: Edit3,         color: "bg-info/10 text-info",               label: "Updated" },
  STAGE_CHANGED:         { icon: TrendingUp,    color: "bg-primary/10 text-primary",         label: "Stage" },
  ASSIGNMENT_CHANGED:    { icon: UserCheck,     color: "bg-primary/10 text-primary",         label: "Assigned" },
  CALL_MADE:             { icon: PhoneCall,     color: "bg-success/10 text-success",         label: "Outbound Call" },
  CALL_RECEIVED:         { icon: PhoneCall,     color: "bg-success/10 text-success",         label: "Inbound Call" },
  CALL_MISSED:           { icon: AlertCircle,   color: "bg-destructive/10 text-destructive", label: "Missed Call" },
  DISPOSITION_SUBMITTED: { icon: CheckCircle2,  color: "bg-success/10 text-success",         label: "Disposition" },
  REMINDER_SET:          { icon: Clock,         color: "bg-warning/10 text-warning",         label: "Follow-up" },
  REMINDER_COMPLETED:    { icon: CheckCircle2,  color: "bg-success/10 text-success",         label: "Completed" },
  WHATSAPP_SENT:         { icon: MessageCircle, color: "bg-info/10 text-info",               label: "WA Sent" },
  WHATSAPP_RECEIVED:     { icon: MessageCircle, color: "bg-emerald-500/10 text-emerald-600", label: "WA Reply" },
  DOCUMENT_UPLOADED:     { icon: FileText,      color: "bg-primary/10 text-primary",         label: "Document" },
  DOCUMENT_SHARED:       { icon: FileText,      color: "bg-info/10 text-info",               label: "Doc Shared" },
  NOTE_ADDED:            { icon: FileText,      color: "bg-muted text-muted-foreground",     label: "Note" },
  CONSENT_UPDATED:       { icon: CheckCircle2,  color: "bg-muted text-muted-foreground",     label: "Consent" },
  EMAIL_SENT:            { icon: FileText,      color: "bg-info/10 text-info",               label: "Email" },
  DEFAULT:               { icon: Activity,      color: "bg-muted text-muted-foreground",     label: "Activity" },
};

const PAGE_SIZES = [25, 50, 100];

export default function ActivityLogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-muted-foreground">Loading Activity Log...</div>}>
      <ActivityLogContent />
    </Suspense>
  );
}

function ActivityLogContent() {
  const searchParams = useSearchParams();

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [scope, setScope] = useState("team");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [actorFilter, setActorFilter] = useState("ALL");
  const [teamFilter, setTeamFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);

  // Data
  const [data, setData] = useState({ items: [], total: 0, page: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search.trim()); setPage(0); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  // Load users + teams once
  useEffect(() => {
    let active = true;
    Promise.allSettled([usersApi.assignable(), teamsApi.list()]).then(([u, t]) => {
      if (!active) return;
      if (u.status === "fulfilled") {
        const arr = u.value;
        setUsers(Array.isArray(arr) ? arr : arr?.items || arr?.content || []);
      }
      if (t.status === "fulfilled") {
        const arr = t.value;
        setTeams(Array.isArray(arr) ? arr : arr?.items || arr?.content || arr?.data || []);
      }
    });
    return () => { active = false; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await activityLogApi.list({
        page,
        size: pageSize,
        search: debouncedSearch || undefined,
        scope,
        action: actionFilter === "ALL" ? undefined : actionFilter,
        entityType: entityFilter === "ALL" ? undefined : entityFilter,
        actorId: actorFilter === "ALL" ? undefined : actorFilter,
        teamId: teamFilter === "ALL" ? undefined : teamFilter,
        from: dateFrom || undefined,
        to: dateTo || undefined,
      });
      setData(result);
    } catch (err) {
      const msg = err?.message || "Could not load activity log";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, scope, actionFilter, entityFilter, actorFilter, teamFilter, dateFrom, dateTo]);

  useEffect(() => { load(); }, [load]);

  const clearFilters = () => {
    setActionFilter("ALL");
    setEntityFilter("ALL");
    setActorFilter("ALL");
    setTeamFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setPage(0);
  };

  const hasActiveFilters = actionFilter !== "ALL" || entityFilter !== "ALL" || actorFilter !== "ALL" || teamFilter !== "ALL" || dateFrom || dateTo || search;

  const items = data.items || [];

  return (
    <div className="space-y-4 pb-12">
      <PageHeader
        title="Activity Log"
        subtitle={`Full audit trail of all CRM changes · ${data.total ?? 0} records`}
        actions={
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading} className="h-8 gap-1.5 text-xs">
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Events", value: data.total ?? 0, color: "text-foreground" },
          { label: "This Page", value: items.length, color: "text-foreground" },
          { label: "Page", value: `${(data.page ?? 0) + 1} / ${data.totalPages ?? 1}`, color: "text-muted-foreground" },
          { label: "Per Page", value: pageSize, color: "text-muted-foreground" },
        ].map((s) => (
          <Card key={s.label} className="p-3 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{s.label}</span>
            <span className={cn("text-sm font-bold tabular-nums", s.color)}>{s.value}</span>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-3 space-y-3">
        {/* Row 1: Search + Scope */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by lead name, phone, user, action..."
              className="h-8 pl-8 pr-8 text-xs"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Select value={scope} onValueChange={(v) => { setScope(v); setPage(0); }}>
            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="team" className="text-xs">Team View</SelectItem>
              <SelectItem value="my" className="text-xs">My Activity</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Row 2: Advanced Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground shrink-0">
            <Filter className="h-3 w-3" />
            Filters:
          </div>

          <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(0); }}>
            <SelectTrigger className="h-8 w-44 text-xs"><SelectValue placeholder="All Actions" /></SelectTrigger>
            <SelectContent>
              {ACTION_TYPES.map((a) => (
                <SelectItem key={a.value} value={a.value} className="text-xs">{a.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(0); }}>
            <SelectTrigger className="h-8 w-36 text-xs"><SelectValue placeholder="All Entities" /></SelectTrigger>
            <SelectContent>
              {ENTITY_TYPES.map((e) => (
                <SelectItem key={e.value} value={e.value} className="text-xs">{e.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {users.length > 0 && (
            <Select value={actorFilter} onValueChange={(v) => { setActorFilter(v); setPage(0); }}>
              <SelectTrigger className="h-8 w-40 text-xs"><SelectValue placeholder="All Staff" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">All Staff</SelectItem>
                {users.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                    {u.fullName || u.name || u.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {teams.length > 0 && (
            <Select value={teamFilter} onValueChange={(v) => { setTeamFilter(v); setPage(0); }}>
              <SelectTrigger className="h-8 w-36 text-xs"><SelectValue placeholder="All Teams" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">All Teams</SelectItem>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={String(t.id)} className="text-xs">{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex items-center gap-1">
            <span className="text-[11px] text-muted-foreground shrink-0">From:</span>
            <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(0); }} className="h-8 w-36 text-xs" />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-muted-foreground shrink-0">To:</span>
            <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(0); }} className="h-8 w-36 text-xs" />
          </div>

          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-[11px] text-destructive hover:text-destructive/80 font-medium">
              <X className="h-3 w-3" />
              Clear all
            </button>
          )}
        </div>
      </Card>

      {/* Error Banner */}
      {error && (
        <Card className="p-3 border border-destructive/30 bg-destructive/5 flex items-center justify-between gap-3">
          <span className="text-xs text-destructive">{error}</span>
          <Button type="button" size="sm" variant="outline" onClick={load} className="h-7 text-xs">
            Retry
          </Button>
        </Card>
      )}

      {/* Table */}
      <Card className="overflow-hidden">
        {/* Table Header */}
        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-2">
          <span className="text-[11px] text-muted-foreground">
            {loading ? "Loading..." : `${items.length} of ${data.total ?? 0} events`}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground">Rows:</span>
            <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(0); }}>
              <SelectTrigger className="h-6 w-16 text-xs border-0 bg-transparent p-0 pr-4"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((s) => (
                  <SelectItem key={s} value={String(s)} className="text-xs">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading && items.length === 0 ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="h-8 w-8 rounded-lg bg-muted/50 animate-pulse shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-2/3 rounded bg-muted/50 animate-pulse" />
                  <div className="h-2.5 w-1/2 rounded bg-muted/40 animate-pulse" />
                </div>
                <div className="h-3 w-20 rounded bg-muted/40 animate-pulse" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Activity className="h-10 w-10 mx-auto text-muted-foreground/40" />
            <p className="text-sm font-semibold text-foreground">No activity found</p>
            <p className="text-xs text-muted-foreground">
              {hasActiveFilters ? "Try clearing filters or adjusting the date range." : "CRM activity will appear here as your team works leads, logs calls, and makes changes."}
            </p>
            {hasActiveFilters && (
              <Button type="button" size="sm" variant="outline" onClick={clearFilters} className="h-7 text-xs gap-1">
                <X className="h-3 w-3" /> Clear Filters
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {items.map((event) => {
              const meta = ACTION_META[event.action] || ACTION_META.DEFAULT;
              const Icon = meta.icon;
              const leadHref = event.entityType === "LEAD" && event.entityId
                ? `/leads/active/${encodeLeadId(event.entityId)}`
                : null;
              const ts = event.createdAt || event.timestamp || event.ts;

              return (
                <div key={event.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                  {/* Icon */}
                  <span className={cn("h-8 w-8 rounded-lg flex items-center justify-center shrink-0", meta.color)}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>

                  {/* Main content */}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className={cn("text-[10px] h-4 px-1.5 font-medium border-0", meta.color)}>
                        {meta.label}
                      </Badge>
                      {event.entityType && event.entityType !== "DEFAULT" && (
                        <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                          {event.entityType}
                        </Badge>
                      )}
                    </div>

                    <p className="text-xs font-medium text-foreground truncate">
                      {event.description || event.message || `${event.action?.replace(/_/g, " ")}`}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {event.actorName && (
                        <span className="font-medium text-foreground/80">{event.actorName}</span>
                      )}
                      {event.entityName && leadHref ? (
                        <Link href={leadHref} className="text-primary hover:underline font-medium inline-flex items-center gap-0.5">
                          {event.entityName}
                          <ArrowUpRight className="h-2.5 w-2.5" />
                        </Link>
                      ) : event.entityName ? (
                        <span>{event.entityName}</span>
                      ) : null}
                      {event.teamName && <span>· {event.teamName}</span>}
                      {event.oldValue && event.newValue && (
                        <span className="font-mono">
                          <span className="text-destructive line-through">{event.oldValue}</span>
                          {" → "}
                          <span className="text-success">{event.newValue}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Timestamp */}
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums shrink-0 whitespace-nowrap">
                    <Clock className="h-3 w-3" />
                    <span title={ts ? format(new Date(ts), "dd MMM yyyy, hh:mm:ss a") : ""}>
                      {ts ? formatDistanceToNowStrict(new Date(ts), { addSuffix: true }) : "—"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-2.5 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Page {(data.page ?? 0) + 1} of {data.totalPages} · {data.total} total
            </span>
            <div className="flex items-center gap-1">
              <Button type="button" size="sm" variant="outline" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} className="h-7 px-2.5 text-xs gap-1">
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>

              {/* Page number buttons */}
              {Array.from({ length: Math.min(5, data.totalPages) }, (_, i) => {
                const p = Math.max(0, Math.min(page - 2, data.totalPages - 5)) + i;
                return (
                  <Button key={p} type="button" size="sm" variant={p === page ? "default" : "outline"} onClick={() => setPage(p)} className="h-7 w-7 p-0 text-xs">
                    {p + 1}
                  </Button>
                );
              })}

              <Button type="button" size="sm" variant="outline" disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="h-7 px-2.5 text-xs gap-1">
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
