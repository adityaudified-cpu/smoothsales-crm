"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  format, formatDistanceToNowStrict, subDays,
  startOfDay, endOfDay, parseISO, isToday, isYesterday,
} from "date-fns";
import {
  Activity, AlertCircle, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight,
  Clock, Download, Edit3, FileText, MessageCircle, PhoneCall, Plus,
  RefreshCw, Search, TrendingUp, UserCheck, X, SlidersHorizontal, Calendar,
  Users, Tag, Layers, Eye, ChevronDown, Check, Inbox, ArrowRight,
  List, AlignLeft,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { apiRequest, unwrapPage } from "@/lib/api/client";
import { usersApi, teamsApi } from "@/lib/api/users";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

// ─── API ──────────────────────────────────────────────────────────────────────
const activityLogApi = {
  list: ({ page = 0, size = 50, search, actorIds, teamIds, action, entityType, from, to, scope, signal } = {}) =>
    apiRequest("/activity-log", {
      query: { page, size, search, actorIds, teamIds, action, entityType, from, to, scope },
      signal,
    }).then(unwrapPage),
};

// ─── Constants ────────────────────────────────────────────────────────────────
const ACTION_GROUPS = [
  {
    label: "Lead Events",
    actions: [
      { value: "LEAD_CREATED", label: "Lead Created" },
      { value: "LEAD_UPDATED", label: "Lead Updated" },
      { value: "LEAD_DELETED", label: "Lead Deleted" },
      { value: "STAGE_CHANGED", label: "Stage Changed" },
      { value: "ASSIGNMENT_CHANGED", label: "Assignment Changed" },
    ],
  },
  {
    label: "Calls",
    actions: [
      { value: "CALL_MADE", label: "Outbound Call" },
      { value: "CALL_RECEIVED", label: "Inbound Call" },
      { value: "CALL_MISSED", label: "Missed Call" },
      { value: "DISPOSITION_SUBMITTED", label: "Call Disposition" },
    ],
  },
  {
    label: "Follow-ups",
    actions: [
      { value: "REMINDER_SET", label: "Follow-up Set" },
      { value: "REMINDER_UPDATED", label: "Follow-up Updated" },
      { value: "REMINDER_COMPLETED", label: "Follow-up Completed" },
      { value: "REMINDER_CANCELLED", label: "Follow-up Cancelled" },
      { value: "REMINDER_SNOOZED", label: "Follow-up Snoozed" },
    ],
  },
  {
    label: "Messaging",
    actions: [
      { value: "WHATSAPP_SENT", label: "WhatsApp Sent" },
      { value: "WHATSAPP_RECEIVED", label: "WhatsApp Received" },
      { value: "EMAIL_SENT", label: "Email Sent" },
      { value: "NOTE_ADDED", label: "Note Added" },
    ],
  },
  {
    label: "Documents & Other",
    actions: [
      { value: "DOCUMENT_UPLOADED", label: "Document Uploaded" },
      { value: "DOCUMENT_SHARED", label: "Document Shared" },
      { value: "CONSENT_UPDATED", label: "Consent Updated" },
    ],
  },
];

const ALL_ACTIONS = ACTION_GROUPS.flatMap((g) => g.actions);

const ENTITY_TYPES = [
  { value: "LEAD", label: "Leads" },
  { value: "CALL", label: "Calls" },
  { value: "FOLLOWUP", label: "Follow-ups" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "DOCUMENT", label: "Documents" },
  { value: "NOTE", label: "Notes" },
];

const DATE_PRESETS = [
  { label: "Today", from: () => format(startOfDay(new Date()), "yyyy-MM-dd"), to: () => format(endOfDay(new Date()), "yyyy-MM-dd") },
  { label: "Yesterday", from: () => format(startOfDay(subDays(new Date(), 1)), "yyyy-MM-dd"), to: () => format(endOfDay(subDays(new Date(), 1)), "yyyy-MM-dd") },
  { label: "Last 7 days", from: () => format(subDays(new Date(), 7), "yyyy-MM-dd"), to: () => format(new Date(), "yyyy-MM-dd") },
  { label: "Last 30 days", from: () => format(subDays(new Date(), 30), "yyyy-MM-dd"), to: () => format(new Date(), "yyyy-MM-dd") },
  { label: "Last 90 days", from: () => format(subDays(new Date(), 90), "yyyy-MM-dd"), to: () => format(new Date(), "yyyy-MM-dd") },
];

const ACTION_META = {
  LEAD_CREATED:          { icon: Plus,          color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", label: "Created",       ring: "border-emerald-200 dark:border-emerald-800" },
  LEAD_UPDATED:          { icon: Edit3,         color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",          label: "Updated",       ring: "border-blue-200 dark:border-blue-800" },
  LEAD_DELETED:          { icon: X,             color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",          label: "Deleted",       ring: "border-rose-200 dark:border-rose-800" },
  STAGE_CHANGED:         { icon: TrendingUp,    color: "bg-violet-500/10 text-violet-600 dark:text-violet-400",    label: "Stage Changed", ring: "border-violet-200 dark:border-violet-800" },
  ASSIGNMENT_CHANGED:    { icon: UserCheck,     color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",    label: "Assigned",      ring: "border-indigo-200 dark:border-indigo-800" },
  CALL_MADE:             { icon: PhoneCall,     color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", label: "Outbound Call", ring: "border-emerald-200 dark:border-emerald-800" },
  CALL_RECEIVED:         { icon: PhoneCall,     color: "bg-teal-500/10 text-teal-600 dark:text-teal-400",          label: "Inbound Call",  ring: "border-teal-200 dark:border-teal-800" },
  CALL_MISSED:           { icon: AlertCircle,   color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",          label: "Missed Call",   ring: "border-rose-200 dark:border-rose-800" },
  DISPOSITION_SUBMITTED: { icon: CheckCircle2,  color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", label: "Disposition",   ring: "border-emerald-200 dark:border-emerald-800" },
  REMINDER_SET:          { icon: Clock,         color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",       label: "Follow-up Set", ring: "border-amber-200 dark:border-amber-800" },
  REMINDER_UPDATED:      { icon: Edit3,         color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",       label: "FU Updated",    ring: "border-amber-200 dark:border-amber-800" },
  REMINDER_COMPLETED:    { icon: CheckCircle2,  color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", label: "FU Completed",  ring: "border-emerald-200 dark:border-emerald-800" },
  REMINDER_CANCELLED:    { icon: X,             color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",          label: "FU Cancelled",  ring: "border-rose-200 dark:border-rose-800" },
  REMINDER_SNOOZED:      { icon: Clock,         color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",       label: "FU Snoozed",    ring: "border-slate-200 dark:border-slate-800" },
  WHATSAPP_SENT:         { icon: MessageCircle, color: "bg-green-500/10 text-green-600 dark:text-green-400",       label: "WA Sent",       ring: "border-green-200 dark:border-green-800" },
  WHATSAPP_RECEIVED:     { icon: MessageCircle, color: "bg-teal-500/10 text-teal-600 dark:text-teal-400",          label: "WA Received",   ring: "border-teal-200 dark:border-teal-800" },
  EMAIL_SENT:            { icon: FileText,      color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",          label: "Email Sent",    ring: "border-blue-200 dark:border-blue-800" },
  NOTE_ADDED:            { icon: FileText,      color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",       label: "Note Added",    ring: "border-slate-200 dark:border-slate-800" },
  DOCUMENT_UPLOADED:     { icon: FileText,      color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",    label: "Doc Uploaded",  ring: "border-indigo-200 dark:border-indigo-800" },
  DOCUMENT_SHARED:       { icon: FileText,      color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",          label: "Doc Shared",    ring: "border-blue-200 dark:border-blue-800" },
  CONSENT_UPDATED:       { icon: CheckCircle2,  color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",       label: "Consent",       ring: "border-slate-200 dark:border-slate-800" },
  DEFAULT:               { icon: Activity,      color: "bg-muted text-muted-foreground",                           label: "Activity",      ring: "border-border" },
};

const PAGE_SIZES = [25, 50, 100];

const GROUP_COLORS = {
  "Lead Events":       "bg-violet-500",
  "Calls":             "bg-emerald-500",
  "Follow-ups":        "bg-amber-500",
  "Messaging":         "bg-blue-500",
  "Documents & Other": "bg-indigo-500",
  "Other":             "bg-slate-400",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function toIsoBound(dateStr, isEnd) {
  if (!dateStr) return undefined;
  try {
    const parsed = parseISO(dateStr);
    if (Number.isNaN(parsed.getTime())) return undefined;
    return (isEnd ? endOfDay(parsed) : startOfDay(parsed)).toISOString();
  } catch {
    return undefined;
  }
}

function getDateLabel(dateStr) {
  const d = new Date(dateStr);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEEE, dd MMM yyyy");
}

function exportToCsv(items) {
  const headers = ["Time", "Actor", "Role", "Action", "Entity", "Entity Type", "Team", "IP"];
  const rows = items.map((i) => [
    i.createdAt ? format(new Date(i.createdAt), "dd/MM/yyyy HH:mm:ss") : "",
    i.actorName || "System",
    i.actorRole || "",
    i.action || "",
    i.entityName || "",
    i.entityType || "",
    i.teamName || "",
    i.ipAddress || "",
  ]);
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `activity-log-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── MultiSelectPopover ───────────────────────────────────────────────────────
function MultiSelectPopover({ label, icon: Icon, options, selected, onChange, grouped = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const count = selected.length;

  const toggle = (val) =>
    onChange(selected.includes(val) ? selected.filter((v) => v !== val) : [...selected, val]);

  const filtered = grouped
    ? options
        .map((g) => ({ ...g, actions: g.actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase())) }))
        .filter((g) => g.actions.length > 0)
    : options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
            count > 0
              ? "border-primary/50 bg-primary/[0.06] text-primary"
              : "border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted/50"
          )}
        >
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
          {label}
          {count > 0 && (
            <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground px-1">
              {count}
            </span>
          )}
          <ChevronDown className="h-3 w-3 ml-0.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="p-2 border-b border-border">
          <div className="relative">
            <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search..."
              className="w-full h-7 pl-7 pr-2 text-xs rounded-md border border-border bg-background outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto p-1">
          {count > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs text-destructive hover:bg-destructive/5 rounded-md"
            >
              <X className="h-3 w-3" /> Clear all
            </button>
          )}
          {grouped
            ? filtered.map((group) => (
                <div key={group.label}>
                  <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
                    {group.label}
                  </div>
                  {group.actions.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => toggle(a.value)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md hover:bg-muted/50 transition-colors"
                    >
                      <div className={cn("h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0", selected.includes(a.value) ? "bg-primary border-primary" : "border-border")}>
                        {selected.includes(a.value) && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                      </div>
                      {a.label}
                    </button>
                  ))}
                </div>
              ))
            : filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => toggle(o.value)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-md hover:bg-muted/50 transition-colors"
                >
                  <div className={cn("h-3.5 w-3.5 rounded border flex items-center justify-center shrink-0", selected.includes(o.value) ? "bg-primary border-primary" : "border-border")}>
                    {selected.includes(o.value) && <Check className="h-2.5 w-2.5 text-primary-foreground" />}
                  </div>
                  {o.label}
                </button>
              ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ─── DateRangeFilter ──────────────────────────────────────────────────────────
function DateRangeFilter({ dateFrom, dateTo, onFromChange, onToChange, onClear }) {
  const [open, setOpen] = useState(false);
  const hasRange = dateFrom || dateTo;

  const applyPreset = (preset) => {
    onFromChange(preset.from());
    onToChange(preset.to());
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors",
            hasRange
              ? "border-primary/50 bg-primary/[0.06] text-primary"
              : "border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted/50"
          )}
        >
          <Calendar className="h-3.5 w-3.5 shrink-0" />
          {hasRange ? `${dateFrom || "…"} → ${dateTo || "…"}` : "Date Range"}
          <ChevronDown className="h-3 w-3 ml-0.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3 space-y-3" align="start">
        <div className="text-xs font-semibold text-foreground">Quick Presets</div>
        <div className="flex flex-wrap gap-1.5">
          {DATE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="h-6 px-2 rounded-md border border-border text-[11px] hover:bg-muted/60 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
        <Separator />
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground w-8 shrink-0">From</span>
            <Input type="date" value={dateFrom} onChange={(e) => onFromChange(e.target.value)} className="h-7 text-xs flex-1" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground w-8 shrink-0">To</span>
            <Input type="date" value={dateTo} onChange={(e) => onToChange(e.target.value)} className="h-7 text-xs flex-1" />
          </div>
        </div>
        {hasRange && (
          <button
            type="button"
            onClick={() => { onClear(); setOpen(false); }}
            className="w-full flex items-center justify-center gap-1 text-[11px] text-destructive hover:text-destructive/80 font-medium"
          >
            <X className="h-3 w-3" /> Clear date range
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ─── FilterChip ───────────────────────────────────────────────────────────────
function FilterChip({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 h-6 px-2 rounded-full border border-primary/30 bg-primary/[0.06] text-[11px] font-medium text-primary">
      {label}
      <button type="button" onClick={onRemove} className="hover:text-destructive transition-colors">
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

// ─── renderDetail ─────────────────────────────────────────────────────────────
function renderDetail(action, details, description) {
  const fallback = description ? <span className="text-[11px] text-muted-foreground">{description}</span> : null;
  if (!details) return fallback;

  const d = typeof details === "string"
    ? (() => { try { const p = JSON.parse(details); return p && typeof p === "object" ? p : { note: details }; } catch { return { note: details }; } })()
    : details;

  const Arrow = () => <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />;

  switch (action) {
    case "STAGE_CHANGED":
      if (d.fromStage || d.toStage) return (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          {d.fromStage && <Badge variant="outline" className="text-[10px] h-4 px-1.5">{d.fromStage}</Badge>}
          {d.fromStage && d.toStage && <Arrow />}
          {d.toStage && <Badge className="text-[10px] h-4 px-1.5 bg-violet-500/10 text-violet-600 border-violet-200">{d.toStage}</Badge>}
        </span>
      );
      return fallback;

    case "ASSIGNMENT_CHANGED":
      if (d.fromUser || d.toUser) return (
        <span className="inline-flex items-center gap-1.5 flex-wrap">
          {d.fromUser && <span className="text-muted-foreground text-[11px]">{d.fromUser}</span>}
          {d.fromUser && d.toUser && <Arrow />}
          {d.toUser && <span className="font-medium text-[11px]">{d.toUser}</span>}
        </span>
      );
      return fallback;

    case "LEAD_UPDATED":
      if (d.changes && Array.isArray(d.changes)) return (
        <span className="inline-flex flex-wrap gap-x-3 gap-y-0.5">
          {d.changes.slice(0, 4).map((c, i) => (
            <span key={i} className="inline-flex items-center gap-1 text-[11px]">
              <span className="text-muted-foreground capitalize">{c.field}:</span>
              {c.oldValue != null && <span className="line-through text-muted-foreground/60">{String(c.oldValue).slice(0, 20)}</span>}
              {c.oldValue != null && c.newValue != null && <Arrow />}
              {c.newValue != null && <span className="font-medium">{String(c.newValue).slice(0, 20)}</span>}
            </span>
          ))}
          {d.changes.length > 4 && <span className="text-muted-foreground text-[11px]">+{d.changes.length - 4} more</span>}
        </span>
      );
      return d.summary ? <span className="text-[11px] text-muted-foreground">{d.summary}</span> : fallback;

    case "CALL_MADE":
    case "CALL_RECEIVED":
    case "CALL_MISSED":
      if (d.duration || d.disposition || d.phone) return (
        <span className="inline-flex items-center gap-2 flex-wrap text-[11px]">
          {d.duration && <span className="text-muted-foreground">Duration: <span className="font-medium text-foreground">{d.duration}</span></span>}
          {d.disposition && <Badge variant="outline" className="text-[10px] h-4 px-1.5">{d.disposition}</Badge>}
          {d.phone && <span className="text-muted-foreground">{d.phone}</span>}
        </span>
      );
      return fallback;

    case "REMINDER_SET":
    case "REMINDER_UPDATED":
    case "REMINDER_COMPLETED":
    case "REMINDER_SNOOZED":
      if (d.type || d.scheduledAt || d.note) return (
        <span className="inline-flex items-center gap-2 flex-wrap text-[11px]">
          {d.type && <Badge variant="outline" className="text-[10px] h-4 px-1.5">{d.type}</Badge>}
          {d.scheduledAt && <span className="text-muted-foreground">Due: <span className="font-medium text-foreground">{d.scheduledAt}</span></span>}
          {d.note && <span className="text-muted-foreground truncate max-w-[200px]">{d.note}</span>}
        </span>
      );
      return fallback;

    case "WHATSAPP_SENT":
    case "WHATSAPP_RECEIVED":
      return d.message ? <span className="text-[11px] text-muted-foreground truncate max-w-[300px] italic">&ldquo;{d.message}&rdquo;</span> : fallback;

    case "NOTE_ADDED":
      return d.content ? <span className="text-[11px] text-muted-foreground truncate max-w-[300px] italic">&ldquo;{d.content}&rdquo;</span> : fallback;

    case "DOCUMENT_UPLOADED":
    case "DOCUMENT_SHARED":
      return d.fileName ? (
        <span className="inline-flex items-center gap-1 text-[11px]">
          <FileText className="h-3 w-3 text-muted-foreground" />
          <span className="font-medium">{d.fileName}</span>
          {d.fileSize && <span className="text-muted-foreground">({d.fileSize})</span>}
        </span>
      ) : fallback;

    default:
      if (d.description) return <span className="text-[11px] text-muted-foreground">{d.description}</span>;
      if (d.note) return <span className="text-[11px] text-muted-foreground italic">&ldquo;{d.note}&rdquo;</span>;
      return fallback;
  }
}

// ─── ActivityRow ──────────────────────────────────────────────────────────────
function ActivityRow({ item }) {
  const meta = ACTION_META[item.action] || ACTION_META.DEFAULT;
  const Icon = meta.icon;
  const detail = renderDetail(item.action, item.details, item.description);
  const leadId = item.entityType === "LEAD" && item.entityId ? encodeLeadId(item.entityId) : null;

  return (
    <div className="group flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors border-b border-border/50 last:border-0">
      <div className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border", meta.color, meta.ring)}>
        <Icon className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-foreground">{item.actorName || "System"}</span>
          {item.actorRole && (
            <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">{item.actorRole}</Badge>
          )}
          <span className="text-xs text-muted-foreground">{meta.label}</span>
          {item.entityName && (
            <>
              <span className="text-muted-foreground/40 text-xs">·</span>
              {leadId ? (
                <Link href={`/leads/active/${leadId}`} className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-0.5">
                  {item.entityName}<ArrowUpRight className="h-3 w-3" />
                </Link>
              ) : (
                <span className="text-xs font-medium text-foreground">{item.entityName}</span>
              )}
            </>
          )}
        </div>

        {detail && <div className="flex items-center gap-1 flex-wrap">{detail}</div>}

        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[11px] text-muted-foreground" title={item.createdAt}>
            {item.createdAt ? formatDistanceToNowStrict(new Date(item.createdAt), { addSuffix: true }) : "—"}
          </span>
          {item.createdAt && (
            <span className="text-[11px] text-muted-foreground/60">
              {format(new Date(item.createdAt), "hh:mm a")}
            </span>
          )}
          {item.teamName && (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <Users className="h-3 w-3" />{item.teamName}
            </span>
          )}
          {item.ipAddress && (
            <span className="text-[11px] text-muted-foreground/50">IP: {item.ipAddress}</span>
          )}
        </div>
      </div>

      <div className="shrink-0 hidden sm:block">
        <Badge variant="outline" className={cn("text-[10px] h-5 px-1.5 font-normal border", meta.ring, meta.color)}>
          {item.action?.replace(/_/g, " ")}
        </Badge>
      </div>
    </div>
  );
}

// ─── DateGroupHeader ──────────────────────────────────────────────────────────
function DateGroupHeader({ label, count }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-muted/40 border-b border-border sticky top-0 z-[1]">
      <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <span className="text-xs font-semibold text-foreground">{label}</span>
      <span className="text-[11px] text-muted-foreground">{count} {count === 1 ? "activity" : "activities"}</span>
    </div>
  );
}

// ─── StatsBar ─────────────────────────────────────────────────────────────────
function StatsBar({ items, total }) {
  const counts = items.reduce((acc, item) => {
    const group = ACTION_GROUPS.find((g) => g.actions.some((a) => a.value === item.action));
    const key = group?.label || "Other";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  if (items.length === 0) return null;

  return (
    <div className="px-4 py-2 border-b border-border bg-muted/20 flex items-center gap-4 flex-wrap">
      {Object.entries(counts).map(([key, count]) => (
        <div key={key} className="flex items-center gap-1.5">
          <div className={cn("h-2 w-2 rounded-full", GROUP_COLORS[key] || "bg-slate-400")} />
          <span className="text-[11px] text-muted-foreground">{key}</span>
          <span className="text-[11px] font-semibold text-foreground">{count}</span>
        </div>
      ))}
      <div className="ml-auto text-[11px] text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{items.length}</span>
        {total > items.length && <> of <span className="font-semibold text-foreground">{total.toLocaleString()}</span> total</>}
      </div>
    </div>
  );
}

// ─── Main Content ─────────────────────────────────────────────────────────────
function ActivityLogContent() {
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [selectedActions, setSelectedActions] = useState([]);
  const [selectedEntityTypes, setSelectedEntityTypes] = useState([]);
  const [selectedActors, setSelectedActors] = useState([]);
  const [selectedTeams, setSelectedTeams] = useState([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [scope, setScope] = useState("all");
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(0);
  const [viewMode, setViewMode] = useState("list"); // "list" | "timeline"

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);

  const abortRef = useRef(null);

  useEffect(() => {
    usersApi
      .list({ size: 200 })
      .then((r) => setUsers(r?.items || r?.content || (Array.isArray(r) ? r : [])))
      .catch(() =>
        usersApi.assignable()
          .then((r) => setUsers(Array.isArray(r) ? r : r?.items || r?.content || []))
          .catch(() => {})
      );
    teamsApi
      .list()
      .then((r) => setTeams(Array.isArray(r) ? r : r?.items || r?.content || []))
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    try {
      const result = await activityLogApi.list({
        page,
        size: pageSize,
        search: search || undefined,
        actorIds: selectedActors.length > 0 ? selectedActors.join(",") : undefined,
        teamIds: selectedTeams.length > 0 ? selectedTeams.join(",") : undefined,
        action: selectedActions.length > 0 ? selectedActions.join(",") : undefined,
        entityType: selectedEntityTypes.length > 0 ? selectedEntityTypes.join(",") : undefined,
        from: toIsoBound(dateFrom, false),
        to: toIsoBound(dateTo, true),
        scope: scope !== "all" ? scope : undefined,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      setItems(result.items || []);
      setTotal(result.total || 0);
      setTotalPages(result.totalPages || 1);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "Failed to load activity log");
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, [page, pageSize, search, selectedActions, selectedEntityTypes, selectedActors, selectedTeams, dateFrom, dateTo, scope]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    setPage(0);
  }, [search, selectedActions, selectedEntityTypes, selectedActors, selectedTeams, dateFrom, dateTo, scope, pageSize]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearch(searchInput);
  };

  const clearAllFilters = () => {
    setSearch(""); setSearchInput("");
    setSelectedActions([]); setSelectedEntityTypes([]);
    setSelectedActors([]); setSelectedTeams([]);
    setDateFrom(""); setDateTo("");
    setScope("all");
    setPage(0);
  };

  const activeFilterCount =
    (search ? 1 : 0) +
    selectedActions.length +
    selectedEntityTypes.length +
    selectedActors.length +
    selectedTeams.length +
    (dateFrom || dateTo ? 1 : 0) +
    (scope !== "all" ? 1 : 0);

  const userOptions = users.map((u) => ({
    value: String(u.id),
    label: u.fullName || [u.firstName, u.lastName].filter(Boolean).join(" ") || u.name || u.email || String(u.id),
  }));
  const teamOptions = teams.map((t) => ({ value: String(t.id), label: t.name || String(t.id) }));

  // Group items by date for timeline view
  const groupedByDate = viewMode === "timeline"
    ? items.reduce((acc, item) => {
        const key = item.createdAt ? format(new Date(item.createdAt), "yyyy-MM-dd") : "unknown";
        if (!acc[key]) acc[key] = [];
        acc[key].push(item);
        return acc;
      }, {})
    : null;

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        title="Activity Log"
        subtitle="Complete audit trail of all CRM actions and changes"
        actions={
          <div className="flex items-center gap-2">
            {/* View mode toggle */}
            <div className="flex items-center rounded-lg border border-border bg-muted/40 p-0.5" role="group">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                className={cn(
                  "flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors",
                  viewMode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                aria-pressed={viewMode === "timeline"}
                className={cn(
                  "flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors",
                  viewMode === "timeline" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <AlignLeft className="h-3.5 w-3.5" /> Timeline
              </button>
            </div>

            {items.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => exportToCsv(items)} className="gap-1.5">
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-1.5">
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
            </Button>
          </div>
        }
      />

      {/* ── Filter Bar ── */}
      <div className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
        <div className="px-4 py-2.5 space-y-2">
          {/* Row 1: Search + Scope + Page size */}
          <div className="flex items-center gap-2 flex-wrap">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by user, lead, action..."
                className="h-8 pl-8 pr-8 text-xs"
              />
              {searchInput && (
                <button type="button" onClick={() => { setSearchInput(""); setSearch(""); }} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger className="h-8 w-[130px] text-xs">
                <Eye className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">All Activities</SelectItem>
                <SelectItem value="my" className="text-xs">My Activities</SelectItem>
                <SelectItem value="team" className="text-xs">My Team</SelectItem>
              </SelectContent>
            </Select>

            <div className="ml-auto flex items-center gap-2">
              <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
                <SelectTrigger className="h-8 w-[90px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((s) => (
                    <SelectItem key={s} value={String(s)} className="text-xs">{s} / page</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Row 2: Multi-select filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />

            <MultiSelectPopover label="Actions" icon={Activity} options={ACTION_GROUPS} selected={selectedActions} onChange={setSelectedActions} grouped />
            <MultiSelectPopover label="Entity Type" icon={Layers} options={ENTITY_TYPES} selected={selectedEntityTypes} onChange={setSelectedEntityTypes} />
            <MultiSelectPopover label="Users" icon={Users} options={userOptions} selected={selectedActors} onChange={setSelectedActors} />
            <MultiSelectPopover label="Teams" icon={Tag} options={teamOptions} selected={selectedTeams} onChange={setSelectedTeams} />
            <DateRangeFilter
              dateFrom={dateFrom}
              dateTo={dateTo}
              onFromChange={setDateFrom}
              onToChange={setDateTo}
              onClear={() => { setDateFrom(""); setDateTo(""); }}
            />

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-destructive hover:bg-destructive/5 transition-colors ml-auto"
              >
                <X className="h-3.5 w-3.5" /> Clear all ({activeFilterCount})
              </button>
            )}
          </div>

          {/* Row 3: Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {search && <FilterChip label={`Search: "${search}"`} onRemove={() => { setSearch(""); setSearchInput(""); }} />}
              {selectedActions.map((a) => {
                const found = ALL_ACTIONS.find((x) => x.value === a);
                return <FilterChip key={a} label={found?.label || a} onRemove={() => setSelectedActions((p) => p.filter((v) => v !== a))} />;
              })}
              {selectedEntityTypes.map((e) => {
                const found = ENTITY_TYPES.find((x) => x.value === e);
                return <FilterChip key={e} label={found?.label || e} onRemove={() => setSelectedEntityTypes((p) => p.filter((v) => v !== e))} />;
              })}
              {selectedActors.map((id) => {
                const found = userOptions.find((x) => x.value === id);
                return <FilterChip key={id} label={found?.label || id} onRemove={() => setSelectedActors((p) => p.filter((v) => v !== id))} />;
              })}
              {selectedTeams.map((id) => {
                const found = teamOptions.find((x) => x.value === id);
                return <FilterChip key={id} label={found?.label || id} onRemove={() => setSelectedTeams((p) => p.filter((v) => v !== id))} />;
              })}
              {(dateFrom || dateTo) && (
                <FilterChip label={`${dateFrom || "…"} → ${dateTo || "…"}`} onRemove={() => { setDateFrom(""); setDateTo(""); }} />
              )}
              {scope !== "all" && (
                <FilterChip label={scope === "my" ? "My Activities" : "My Team"} onRemove={() => setScope("all")} />
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Results ── */}
      <div className="flex-1 overflow-auto">
        {!loading && items.length > 0 && <StatsBar items={items} total={total} />}

        {error && (
          <div className="m-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            <button type="button" onClick={fetchData} className="ml-auto text-xs underline">Retry</button>
          </div>
        )}

        {loading && (
          <div className="divide-y divide-border/50">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-3 animate-pulse">
                <div className="h-7 w-7 rounded-full bg-muted shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-48 rounded bg-muted" />
                  <div className="h-2.5 w-72 rounded bg-muted" />
                  <div className="h-2 w-32 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
              <Inbox className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">No activities found</p>
            <p className="text-xs text-muted-foreground mt-1">
              {activeFilterCount > 0 ? "Try adjusting your filters" : "Activity will appear here as your team works"}
            </p>
            {activeFilterCount > 0 && (
              <Button variant="outline" size="sm" onClick={clearAllFilters} className="mt-3 gap-1.5">
                <X className="h-3.5 w-3.5" /> Clear filters
              </Button>
            )}
          </div>
        )}

        {/* List view */}
        {!loading && items.length > 0 && viewMode === "list" && (
          <div>
            {items.map((item, idx) => <ActivityRow key={item.id || idx} item={item} />)}
          </div>
        )}

        {/* Timeline view - grouped by date */}
        {!loading && items.length > 0 && viewMode === "timeline" && groupedByDate && (
          <div>
            {Object.entries(groupedByDate).map(([dateKey, dateItems]) => (
              <div key={dateKey}>
                <DateGroupHeader
                  label={dateKey !== "unknown" ? getDateLabel(dateKey) : "Unknown Date"}
                  count={dateItems.length}
                />
                {dateItems.map((item, idx) => <ActivityRow key={item.id || idx} item={item} />)}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <div className="border-t border-border bg-background px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
          <span className="text-xs text-muted-foreground">
            Page <span className="font-medium text-foreground">{page + 1}</span> of{" "}
            <span className="font-medium text-foreground">{totalPages}</span>
            {" · "}
            <span className="font-medium text-foreground">{total.toLocaleString()}</span> total
          </span>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(0)} disabled={page === 0 || loading} title="First page">
              <ChevronLeft className="h-3.5 w-3.5" /><ChevronLeft className="h-3.5 w-3.5 -ml-2" />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0 || loading}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>

            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const start = Math.max(0, Math.min(page - 2, totalPages - 5));
              const p = start + i;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  disabled={loading}
                  className={cn(
                    "h-7 min-w-7 px-2 rounded-md text-xs font-medium transition-colors",
                    p === page ? "bg-primary text-primary-foreground" : "border border-border hover:bg-muted/50 text-muted-foreground"
                  )}
                >
                  {p + 1}
                </button>
              );
            })}

            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1 || loading}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1 || loading} title="Last page">
              <ChevronRight className="h-3.5 w-3.5" /><ChevronRight className="h-3.5 w-3.5 -ml-2" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Export ───────────────────────────────────────────────────────────────────
export default function ActivityLogPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-full py-20">
        <div className="flex flex-col items-center gap-2">
          <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Loading Activity Log...</span>
        </div>
      </div>
    }>
      <ActivityLogContent />
    </Suspense>
  );
}
