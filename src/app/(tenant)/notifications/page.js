"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Bell, BellOff, CalendarClock, Check, MessageCircle, Phone, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { notificationsApi } from "@/lib/api/notifications";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 30;

// Backend types are free-form strings (LEAD_ASSIGNED, REMINDER, CALL, WHATSAPP, ...); match by keyword.
function iconFor(type = "") {
  const t = type.toUpperCase();
  if (t.includes("WHATSAPP")) return MessageCircle;
  if (t.includes("CALL") || t.includes("DISPOSITION")) return Phone;
  if (t.includes("REMIND") || t.includes("FOLLOW")) return CalendarClock;
  if (t.includes("OVERDUE") || t.includes("FAIL") || t.includes("ERROR")) return AlertCircle;
  if (t.includes("LEAD") || t.includes("ASSIGN")) return UserPlus;
  return Bell;
}

function formatWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const minutes = Math.round((Date.now() - d.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async (nextPage = 0) => {
    setError(null);
    nextPage === 0 ? setLoading(true) : setLoadingMore(true);
    try {
      const res = await notificationsApi.list({ page: nextPage, size: PAGE_SIZE });
      setItems((prev) => (nextPage === 0 ? res.items : [...prev, ...res.items]));
      setPage(res.page);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      if (nextPage === 0) setError(err?.message || "Could not load notifications");
      else toast.error(err?.message || "Could not load more notifications");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { load(0); }, [load]);

  const markRead = async (id) => {
    const target = items.find((n) => n.id === id);
    if (!target || target.read) return;
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await notificationsApi.markRead(id);
    } catch (err) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: false } : n)));
      toast.error(err?.message || "Could not mark as read");
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    const before = items;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await notificationsApi.markAllRead();
      toast.success("All notifications marked as read");
    } catch (err) {
      setItems(before);
      toast.error(err?.message || "Could not mark all as read");
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((n) => !n.read).length;
  const visible = filter === "unread" ? items.filter((n) => !n.read) : items;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Lead assignments, follow-up reminders, calls and WhatsApp alerts"
        actions={
          unreadCount > 0 && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={markAllRead} disabled={markingAll}>
              <Check className="h-3.5 w-3.5" aria-hidden />
              Mark all read
            </Button>
          )
        }
      />

      <div role="tablist" aria-label="Filter notifications" className="flex items-center gap-1 border-b border-border">
        {[
          { key: "all", label: "All" },
          { key: "unread", label: unreadCount > 0 ? `Unread (${unreadCount})` : "Unread" },
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={filter === tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              filter === tab.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        {loading ? (
          <ul aria-busy="true" aria-label="Loading notifications" className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-3.5">
                <Skeleton className="h-8 w-8 rounded-md" />
                <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
              </li>
            ))}
          </ul>
        ) : error ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <AlertCircle className="h-6 w-6 text-destructive" aria-hidden />
            <p className="text-sm text-foreground">{error}</p>
            <Button size="sm" variant="outline" onClick={() => load(0)}>Try again</Button>
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <BellOff className="h-6 w-6 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium text-foreground">{filter === "unread" ? "You're all caught up" : "No notifications yet"}</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              New lead assignments, follow-up reminders and inbound messages will show up here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {visible.map((n) => {
              const Icon = iconFor(n.type);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className={cn(
                      "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-150",
                      "hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      !n.read && "bg-accent/30"
                    )}
                    aria-label={`${n.read ? "" : "Unread: "}${n.title}`}
                  >
                    <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border", !n.read ? "text-primary" : "text-muted-foreground")}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span className={cn("text-sm", n.read ? "text-muted-foreground" : "font-semibold text-foreground")}>
                          {!n.read && <span className="mr-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-primary" aria-hidden />}
                          {n.title}
                        </span>
                        <time dateTime={n.createdAt} className="tabular shrink-0 text-xs text-muted-foreground">{formatWhen(n.createdAt)}</time>
                      </span>
                      {n.body && <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{n.body}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!loading && !error && page + 1 < totalPages && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => load(page + 1)} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load older notifications"}
          </Button>
        </div>
      )}
    </div>
  );
}
