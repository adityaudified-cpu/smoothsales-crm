"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, formatDistanceToNowStrict, subDays, startOfDay, endOfDay } from "date-fns";
import {
  Activity, AlertCircle, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight,
  Clock, Download, Edit3, FileText, Filter, MessageCircle, PhoneCall, Plus,
  RefreshCw, Search, TrendingUp, UserCheck, X, SlidersHorizontal, Calendar,
  Users, Tag, Layers, BarChart2, Eye, ChevronDown, Check,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { apiRequest, unwrapPage } from "@/lib/api/client";
import { usersApi, teamsApi } from "@/lib/api/users";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

// ─── API ──────────────────────────────────────────────────────────────────────
const activityLogApi = {
  list: ({ page = 0, size = 50, search, actorId, teamId, action, entityType, from, to, scope } = {}) =>
    apiRequest("/activity-log", {
      query: { page, size, search, actorId, teamId, action, entityType, from, to, scope },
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
  LEAD_CREATED:          { icon: Plus,          color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",   label: "Created",     ring: "border-emerald-200 dark:border-emerald-800" },
  LEAD_UPDATED:          { icon: Edit3,         color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",            label: "Updated",     ring: "border-blue-200 dark:border-blue-800" },
  LEAD_DELETED:          { icon: X,             color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",            label: "Deleted",     ring: "border-rose-200 dark:border-rose-800" },
  STAGE_CHANGED:         { icon: TrendingUp,    color: "bg-violet-500/10 text-violet-600 dark:text-violet-400",      label: "Stage",       ring: "border-violet-200 dark:border-violet-800" },
  ASSIGNMENT_CHANGED:    { icon: UserCheck,     color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",      label: "Assigned",    ring: "border-indigo-200 dark:border-indigo-800" },
  CALL_MADE:             { icon: PhoneCall,     color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",   label: "Outbound",    ring: "border-emerald-200 dark:border-emerald-800" },
  CALL_RECEIVED:         { icon: PhoneCall,     color: "bg-teal-500/10 text-teal-600 dark:text-teal-400",            label: "Inbound",     ring: "border-teal-200 dark:border-teal-800" },
  CALL_MISSED:           { icon: AlertCircle,   color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",            label: "Missed",      ring: "border-rose-200 dark:border-rose-800" },
  DISPOSITION_SUBMITTED: { icon: CheckCircle2,  color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",   label: "Disposition", ring: "border-emerald-200 dark:border-emerald-800" },
  REMINDER_SET:          { icon: Clock,         color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",         label: "Follow-up",   ring: "border-amber-200 dark:border-amber-800" },
  REMINDER_UPDATED:      { icon: Edit3,         color: "bg-amber-500/10 text-amber-600 dark:text-amber-400",         label: "FU Updated",  ring: "border-amber-200 dark:border-amber-800" },
  REMINDER_COMPLETED:    { icon: CheckCircle2,  color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",   label: "FU Done",     ring: "border-emerald-200 dark:border-emerald-800" },
  REMINDER_CANCELLED:    { icon: X,             color: "bg-rose-500/10 text-rose-600 dark:text-rose-400",            label: "FU Cancelled",ring: "border-rose-200 dark:border-rose-800" },
  REMINDER_SNOOZED:      { icon: Clock,         color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",         label: "Snoozed",     ring: "border-slate-200 dark:border-slate-800" },
  WHATSAPP_SENT:         { icon: MessageCircle, color: "bg-green-500/10 text-green-600 dark:text-green-400",         label: "WA Sent",     ring: "border-green-200 dark:border-green-800" },
  WHATSAPP_RECEIVED:     { icon: MessageCircle, color: "bg-teal-500/10 text-teal-600 dark:text-teal-400",            label: "WA Reply",    ring: "border-teal-200 dark:border-teal-800" },
  EMAIL_SENT:            { icon: FileText,      color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",            label: "Email",       ring: "border-blue-200 dark:border-blue-800" },
  NOTE_ADDED:            { icon: FileText,      color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",         label: "Note",        ring: "border-slate-200 dark:border-slate-800" },
  DOCUMENT_UPLOADED:     { icon: FileText,      color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",      label: "Document",    ring: "border-indigo-200 dark:border-indigo-800" },
  DOCUMENT_SHARED:       { icon: FileText,      color: "bg-blue-500/10 text-blue-600 dark:text-blue-400",            label: "Doc Shared",  ring: "border-blue-200 dark:border-blue-800" },
  CONSENT_UPDATED:       { icon: CheckCircle2,  color: "bg-slate-500/10 text-slate-600 dark:text-slate-400",         label: "Consent",     ring: "border-slate-200 dark:border-slate-800" },
  DEFAULT:               { icon: Activity,      color: "bg-muted text-muted-foreground",                             label: "Activity",    ring: "border-border" },
};

const PAGE_SIZES = [25, 50, 100];

// ─── Multi-select dropdown ────────────────────────────────────────────────────
function MultiSelectPopover({ label, icon: Icon, options, selected, onChange, grouped = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const count = selected.length;

  const toggle = (val) => {
    onChange(selected.includes(val) ? selected.filter((v) => v !== val) : [...selected, val]);
  };

  const filtered = grouped
    ? options.map((g) => ({ ...g, actions: g.actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase())) })).filter((g) => g.actions.length > 0)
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
                  <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{group.label}</div>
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

// ─── Date Range Picker ────────────────────────────────────────────────────────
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
          {hasRange
            ? `${dateFrom || "…"} → ${dateTo || "…"}`
            : "Date Range"}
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
          <button type="button" onClick={() => { onClear(); setOpen(false); }} className="w-full flex items-center justify-center gap-1 text-[11px] text-destructive hover:text-destructive/80 font-medium">
            <X className="h-3 w-3" /> Clear date range
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ─── Active Filter Chips ──────────────────────────────────────────────────────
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

export default function ActivityLogPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-muted-foreground">Loading Activity Log...</div>}>
      <ActivityLogContent />
    </Suspense>
  );
}
