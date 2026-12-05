"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Bell, CheckCircle2, FileText, Layers, MessageCircle, Phone, PhoneIncoming, PhoneMissed,
  ShieldCheck, StickyNote, UserPlus, UserRoundCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { customersApi } from "@/lib/api/customers";
import { cn } from "@/lib/utils";
import { Panel, PanelError, STAGE_LABEL, ago, stamp } from "./lead-detail-ui";

const TYPES = {
  LEAD_CREATED: { icon: UserPlus, group: "updates", tone: "text-primary" },
  LEAD_UPDATED: { icon: Activity, group: "updates", tone: "text-muted-foreground" },
  STAGE_CHANGED: { icon: Layers, group: "updates", tone: "text-primary" },
  CALL_MADE: { icon: Phone, group: "calls", tone: "text-success" },
  CALL_RECEIVED: { icon: PhoneIncoming, group: "calls", tone: "text-success" },
  CALL_MISSED: { icon: PhoneMissed, group: "calls", tone: "text-destructive" },
  DISPOSITION_SUBMITTED: { icon: Phone, group: "calls", tone: "text-success" },
  WHATSAPP_SENT: { icon: MessageCircle, group: "whatsapp", tone: "text-success" },
  WHATSAPP_RECEIVED: { icon: MessageCircle, group: "whatsapp", tone: "text-info" },
  EMAIL_SENT: { icon: MessageCircle, group: "updates", tone: "text-info" },
  REMINDER_SET: { icon: Bell, group: "tasks", tone: "text-warning" },
  REMINDER_COMPLETED: { icon: CheckCircle2, group: "tasks", tone: "text-success" },
  DOCUMENT_UPLOADED: { icon: FileText, group: "updates", tone: "text-muted-foreground" },
  DOCUMENT_SHARED: { icon: FileText, group: "updates", tone: "text-muted-foreground" },
  NOTE_ADDED: { icon: StickyNote, group: "notes", tone: "text-foreground" },
  ASSIGNMENT_CHANGED: { icon: UserRoundCog, group: "updates", tone: "text-muted-foreground" },
  CONSENT_UPDATED: { icon: ShieldCheck, group: "updates", tone: "text-muted-foreground" },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "calls", label: "Calls" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "notes", label: "Notes" },
  { id: "tasks", label: "Tasks" },
  { id: "updates", label: "Updates" },
];

const PAGE = 30;

// "Stage changed from NEW to CONTACTED" → "Stage: New → Contacted"
function describe(item) {
  const text = item.description || "";
  const stage = /^Stage changed from (\w+) to (\w+)$/.exec(text);
  if (stage) return `Stage: ${STAGE_LABEL[stage[1]] || stage[1]} → ${STAGE_LABEL[stage[2]] || stage[2]}`;
  return text || String(item.activityType || "Activity").toLowerCase().replace(/_/g, " ");
}

/** The lead's activity log from the server, newest first. */
export function LeadTimeline({ customerId, refreshKey }) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    setState((s) => (s === "ready" ? s : "loading"));
    try {
      const res = await customersApi.timeline(customerId, { page: 0, size: PAGE });
      setItems(res.items || []);
      setPage(0);
      setTotalPages(res.totalPages || 1);
      setState("ready");
    } catch (e) {
      setError(e?.message || "Could not load the activity");
      setState("error");
    }
  }, [customerId]);

  useEffect(() => { load(); }, [load, refreshKey]);

  useEffect(() => {
    const onUpdated = (e) => {
      if (!e?.detail?.lead?.id || String(e.detail.lead.id) === String(customerId)) load();
    };
    window.addEventListener("smoothsales:lead-updated", onUpdated);
    return () => window.removeEventListener("smoothsales:lead-updated", onUpdated);
  }, [load, customerId]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await customersApi.timeline(customerId, { page: page + 1, size: PAGE });
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...(res.items || []).filter((i) => !seen.has(i.id))];
      });
      setPage((p) => p + 1);
      setTotalPages(res.totalPages || 1);
    } catch (e) {
      setError(e?.message || "Could not load older activity");
    } finally {
      setLoadingMore(false);
    }
  };

  const shown = useMemo(
    () => (filter === "all" ? items : items.filter((i) => (TYPES[i.activityType]?.group || "updates") === filter)),
    [items, filter],
  );

  return (
    <Panel
      title="Activity"
      icon={Activity}
      bodyClassName="p-0"
      action={
        <div role="tablist" aria-label="Filter activity" className="-mr-1 flex max-w-full gap-0.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "h-7 shrink-0 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                filter === f.id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      }
    >
      {state === "loading" && (
        <ul className="space-y-4 p-4" aria-busy="true" aria-label="Loading activity">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="flex gap-3">
              <Skeleton className="h-7 w-7 rounded-full" />
              <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-2/3" /><Skeleton className="h-3 w-1/4" /></div>
            </li>
          ))}
        </ul>
      )}

      {state === "error" && <div className="p-4"><PanelError message={error} onRetry={load} /></div>}

      {state === "ready" && shown.length === 0 && (
        <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
          {items.length === 0 ? "Nothing has happened on this lead yet. Calls, messages, notes and changes show up here." : "No activity of this kind yet."}
        </p>
      )}

      {state === "ready" && shown.length > 0 && (
        <ol className="relative px-4 py-3">
          {shown.map((item, idx) => {
            const meta = TYPES[item.activityType] || TYPES.LEAD_UPDATED;
            const Icon = meta.icon;
            const isNote = item.activityType === "NOTE_ADDED";
            return (
              <li key={item.id} className="relative flex gap-3 pb-4 last:pb-1">
                {idx < shown.length - 1 && <span aria-hidden className="absolute left-3.5 top-8 bottom-0 w-px bg-border" />}
                <span className="relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-card">
                  <Icon className={cn("h-3.5 w-3.5", meta.tone)} aria-hidden />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  {isNote ? (
                    <p className="whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 px-3 py-2 text-[13px] text-foreground">{item.description}</p>
                  ) : (
                    <p className="break-words text-[13px] text-foreground">{describe(item)}</p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    <time dateTime={item.createdAt} title={stamp(item.createdAt)}>{ago(item.createdAt)}</time>
                    {item.performedByName && <> · {item.performedByName}</>}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {state === "ready" && page + 1 < totalPages && (
        <div className="border-t border-border p-2 text-center">
          <Button variant="ghost" size="sm" onClick={loadMore} disabled={loadingMore} className="h-8 text-xs">
            {loadingMore ? "Loading…" : "Show older activity"}
          </Button>
        </div>
      )}
    </Panel>
  );
}
