"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import {
  Bell,
  CheckCheck,
  CalendarClock,
  AlertTriangle,
  UserPlus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { notificationsApi } from "@/lib/api/notifications";
import { subscribeCrmQueue } from "@/lib/realtime/crm-socket";
import { extractApiError } from "@/components/followups/followup-constants";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "followup", label: "Follow-ups" },
  { id: "overdue", label: "Overdue" },
  { id: "lead", label: "Leads" },
];

function getNotificationMeta(type = "") {
  const t = String(type).toLowerCase();
  if (t.includes("overdue")) {
    return {
      icon: AlertTriangle,
      badge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
      label: "Overdue",
    };
  }
  if (t.includes("followup") || t.includes("reminder")) {
    return {
      icon: CalendarClock,
      badge: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
      label: "Follow-up",
    };
  }
  if (t.includes("lead")) {
    return {
      icon: UserPlus,
      badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
      label: "Lead",
    };
  }
  return {
    icon: Bell,
    badge: "bg-muted text-muted-foreground border-border",
    label: "System",
  };
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [busyAll, setBusyAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const page = await notificationsApi.list({ page: 0, size: 60 });
      setNotifications(page?.items || page?.content || []);
    } catch (err) {
      toast.error(extractApiError(err, "Could not load notifications"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const unsub = subscribeCrmQueue("/user/queue/notifications", (payload) => {
      if (payload?.id) {
        setNotifications((prev) => {
          if (prev.some((n) => n.id === payload.id)) return prev;
          return [payload, ...prev];
        });
      } else {
        loadNotifications();
      }
    });
    return unsub;
  }, [loadNotifications]);

  const markRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, isRead: true } : n))
    );
    try {
      await notificationsApi.markRead(id);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update notification"));
      loadNotifications();
    }
  };

  const markAllRead = async () => {
    setBusyAll(true);
    try {
      await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(extractApiError(err, "Could not mark all notifications as read"));
    } finally {
      setBusyAll(false);
    }
  };

  const handleSendTest = async () => {
    try {
      await notificationsApi.sendTest();
      toast.success("Test notification dispatched");
      await loadNotifications();
    } catch (err) {
      toast.error(extractApiError(err, "Could not send test notification"));
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read && !n.isRead).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      const isRead = Boolean(n.read || n.isRead);
      const t = String(n.type || "").toLowerCase();
      if (filter === "unread") return !isRead;
      if (filter === "followup") return t.includes("followup") || t.includes("reminder");
      if (filter === "overdue") return t.includes("overdue");
      if (filter === "lead") return t.includes("lead");
      return true;
    });
  }, [notifications, filter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        subtitle="Real-time follow-up alerts, SLA escalations, and lead activity."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadNotifications} className="gap-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleSendTest} className="gap-1.5 text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Test Alert
            </Button>
            <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
              <Link href="/settings">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Preferences
              </Link>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busyAll || unreadCount === 0}
              onClick={markAllRead}
              className="gap-1.5 text-xs"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read ({unreadCount})
            </Button>
          </div>
        }
      />

      {/* Category & Read Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter notifications">
        {FILTER_TABS.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            size="sm"
            variant={filter === tab.id ? "default" : "outline"}
            onClick={() => setFilter(tab.id)}
            className="h-8 text-xs px-3"
          >
            {tab.label}
            {tab.id === "unread" && unreadCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 px-1.5 py-0 text-[10px]">
                {unreadCount}
              </Badge>
            )}
          </Button>
        ))}
      </div>

      {/* Feed */}
      <Card className="divide-y divide-border overflow-hidden">
        {loading && notifications.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="h-8 w-8 mx-auto text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground">No notifications matching this filter</p>
            <p className="text-xs text-muted-foreground">
              Scheduled follow-ups, due callbacks, and SLA escalations appear here in real time.
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const isRead = Boolean(n.read || n.isRead);
            const meta = getNotificationMeta(n.type);
            const Icon = meta.icon;
            const targetHref =
              String(n.type || "").toLowerCase().includes("overdue")
                ? "/activities?bucket=overdue"
                : String(n.type || "").toLowerCase().includes("followup") ||
                  String(n.type || "").toLowerCase().includes("reminder")
                ? "/activities"
                : "/leads/active";

            return (
              <div
                key={n.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 transition-colors ${
                  !isRead ? "bg-primary/[0.03]" : ""
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 rounded-lg border border-border bg-muted/40 p-2 shrink-0">
                    <Icon className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{n.title}</span>
                      <Badge variant="outline" className={`text-[10px] ${meta.badge}`}>
                        {meta.label}
                      </Badge>
                      {!isRead && (
                        <span className="h-2 w-2 rounded-full bg-primary" title="Unread" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{n.body}</p>
                    <p className="text-[11px] text-muted-foreground/80">
                      {n.createdAt
                        ? formatDistanceToNowStrict(new Date(n.createdAt), { addSuffix: true })
                        : "Just now"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <Button variant="ghost" size="sm" asChild className="h-7 px-2.5 text-xs">
                    <Link href={targetHref}>Open</Link>
                  </Button>
                  {!isRead && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => markRead(n.id)}
                      className="h-7 px-2.5 text-xs"
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
