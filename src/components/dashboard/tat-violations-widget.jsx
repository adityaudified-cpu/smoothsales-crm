"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  PhoneCall,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { followupsApi } from "@/lib/api/followups";
import { useCallOutcome } from "@/lib/call-outcome-context";
import { whatsappDirectHref } from "@/lib/dashboard-formatters";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { subscribeCrmQueue } from "@/lib/realtime/crm-socket";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "overdue", label: "Overdue" },
  { id: "today", label: "Today" },
  { id: "site_visits", label: "Site Visits" },
  { id: "all", label: "All" },
];

export function TatViolationsWidget({ scope = "team", onActionComplete = null }) {
  const { openCallOutcomeDrawer } = useCallOutcome();
  const [tab, setTab] = useState("overdue");
  const [counts, setCounts] = useState({ overdue: 0, today: 0, upcoming: 0, completed: 0 });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const abortRef = useRef(null);

  const loadQueue = useCallback(async (targetTab) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    try {
      const apiScope = scope === "my" ? "my" : "team";
      const isSiteVisits = targetTab === "site_visits";
      const data = await followupsApi.list({
        bucket: isSiteVisits ? "all" : targetTab,
        type: isSiteVisits ? "SITE_VISIT" : "ALL",
        scope: apiScope,
        page: 0,
        size: 6,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const nextCounts = {
        overdue: Number(data?.overdueCount || 0),
        today: Number(data?.dueTodayCount || 0),
        upcoming: Number(data?.upcomingCount || 0),
        completed: Number(data?.completedCount || 0),
      };
      setCounts(nextCounts);

      if (targetTab === "overdue" && (data?.items || []).length === 0 && nextCounts.today > 0) {
        const todayData = await followupsApi.list({
          bucket: "today",
          type: "ALL",
          scope: apiScope,
          page: 0,
          size: 6,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setTab("today");
        setItems(todayData?.items || []);
      } else {
        setItems(data?.items || []);
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError(err?.message || "Could not load follow-up queue");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    setLoading(true);
    loadQueue(tab);
    return () => abortRef.current?.abort();
  }, [scope, tab, loadQueue]);

  useEffect(() => {
    const refresh = () => loadQueue(tab);
    const u1 = subscribeCrmQueue("/user/queue/reminders", refresh);
    const u2 = subscribeCrmQueue("/user/queue/disposition", refresh);
    window.addEventListener("smoothsales:lead-updated", refresh);
    return () => {
      u1();
      u2();
      window.removeEventListener("smoothsales:lead-updated", refresh);
    };
  }, [loadQueue, tab]);

  const handleComplete = async (item) => {
    setBusyId(item.id);
    try {
      await followupsApi.complete(item.id, { force: true });
      toast.success(`Completed: ${item.title}`);
      await loadQueue(tab);
      onActionComplete?.();
    } catch (err) {
      toast.error(err?.message || "Failed to complete follow-up");
    } finally {
      setBusyId(null);
    }
  };

  const handleSnooze = async (item) => {
    setBusyId(item.id);
    try {
      await followupsApi.snooze(item.id, { minutes: 60, reason: "Snoozed from Dashboard" });
      toast.success("Snoozed for 1 hour");
      await loadQueue(tab);
      onActionComplete?.();
    } catch (err) {
      toast.error(err?.message || "Failed to snooze follow-up");
    } finally {
      setBusyId(null);
    }
  };

  const handleCall = (item) => {
    if (!item.customerId) {
      toast.info("Open Follow-ups Hub to manage standalone reminders");
      return;
    }
    openCallOutcomeDrawer(
      {
        id: item.customerId,
        lead_name: item.customerName || item.title,
        name: item.customerName || item.title,
        mobile_number: item.customerPhone || "",
        phone: item.customerPhone || "",
      },
      {
        dial: Boolean(item.customerPhone),
        sourceLabel: "Dashboard callback queue",
        onSaved: () => {
          loadQueue(tab);
          onActionComplete?.();
        },
      }
    );
  };

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Follow-ups &amp; Site Visits Queue
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {counts.overdue} overdue · {counts.today} due today · {counts.completed} completed
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
            {TABS.map((t) => {
              const countSuffix =
                t.id === "overdue"
                  ? ` (${counts.overdue})`
                  : t.id === "today"
                  ? ` (${counts.today})`
                  : "";
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "px-2 py-1 rounded-md font-medium transition-colors tabular-nums whitespace-nowrap",
                    tab === t.id
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                  {countSuffix}
                </button>
              );
            })}
          </div>
        </div>

        {loading && items.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-14 rounded-lg bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-lg bg-background/60 p-5 text-center space-y-2">
            <p className="text-xs text-destructive font-medium">{error}</p>
            <Button size="sm" variant="outline" onClick={() => loadQueue(tab)} className="h-7 text-xs gap-1">
              <RefreshCw className="h-3 w-3" />
              Retry
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-2">
            <CheckCircle2 className="h-6 w-6 text-success mx-auto" />
            <div className="text-xs font-semibold text-foreground">
              {tab === "overdue"
                ? "Zero overdue follow-ups right now"
                : tab === "today"
                ? "All callbacks due today are cleared"
                : tab === "site_visits"
                ? "No site visits scheduled yet"
                : "No open follow-ups scheduled"}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Manage full team cadences and recurring reminders in Follow-ups Hub.
            </p>
            <Button size="sm" variant="outline" asChild className="h-7 text-xs mt-1">
              <Link href="/activities">Open Follow-ups Hub</Link>
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {items.map((item) => {
              const dueDate = item.dueAt ? new Date(item.dueAt) : null;
              const hasValidDue = Boolean(dueDate && !Number.isNaN(dueDate.getTime()));
              const isOverdue = hasValidDue ? dueDate.getTime() < Date.now() : Boolean(item.overdue);
              const dueLabel = hasValidDue
                ? isOverdue
                  ? `${formatDistanceToNowStrict(dueDate)} overdue`
                  : `In ${formatDistanceToNowStrict(dueDate)}`
                : "Scheduled";
              const leadHref = item.customerId
                ? `/leads/active/${encodeLeadId(item.customerId)}`
                : "/activities";
              const whatsappUrl = whatsappDirectHref(item.customerPhone);
              const isBusy = busyId === item.id;
              const isVisit = String(item.type || "").toUpperCase() === "SITE_VISIT";

              return (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full shrink-0",
                          isOverdue ? "bg-destructive" : "bg-warning"
                        )}
                      />
                      <Link
                        href={leadHref}
                        className="text-xs font-semibold text-foreground hover:text-primary hover:underline truncate"
                      >
                        {item.customerName || item.title}
                      </Link>
                      {isVisit ? (
                        <Badge
                          variant="outline"
                          className="text-[10px] h-4 px-1.5 bg-primary/10 text-primary border-primary/20 gap-0.5 shrink-0"
                        >
                          <MapPin className="h-2.5 w-2.5" />
                          Visit
                        </Badge>
                      ) : null}
                      {item.priority === "URGENT" || item.priority === "HIGH" ? (
                        <Badge
                          variant={isOverdue ? "destructive" : "secondary"}
                          className="text-[10px] h-4 px-1.5 shrink-0"
                        >
                          {item.priority}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground pl-4">
                      <span className="truncate max-w-[200px]">{item.title}</span>
                      {item.userName ? <span>· {item.userName}</span> : null}
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium tabular-nums",
                          isOverdue ? "text-destructive" : "text-warning"
                        )}
                      >
                        <Clock className="h-3 w-3" />
                        {dueLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 pl-4 sm:pl-0">
                    {item.customerId ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleCall(item)}
                        className="h-7 px-2 text-[11px] gap-1"
                        title="Call and log disposition"
                      >
                        <PhoneCall className="h-3 w-3 text-success" />
                        <span className="hidden xl:inline">Call</span>
                      </Button>
                    ) : null}
                    {whatsappUrl ? (
                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="h-7 w-7 p-0"
                        title="Message on WhatsApp"
                      >
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Message on WhatsApp"
                        >
                          <MessageCircle className="h-3 w-3 text-info" />
                        </a>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => handleSnooze(item)}
                      className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                      title="Snooze 1 hour"
                    >
                      +1h
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => handleComplete(item)}
                      className="h-7 w-7 p-0 text-success hover:text-success hover:bg-success/10"
                      title="Mark completed"
                      aria-label="Mark completed"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <span className="text-muted-foreground inline-flex items-center gap-1.5 tabular-nums">
          <CalendarClock className="h-3.5 w-3.5" />
          {counts.upcoming} scheduled upcoming
        </span>
        <Link
          href={`/activities?bucket=${tab === "all" || tab === "site_visits" ? "all" : tab}`}
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Open Follow-ups Hub
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
