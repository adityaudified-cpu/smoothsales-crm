"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { format, isPast, isToday, isTomorrow } from "date-fns";
import {
  CheckCircle2,
  Clock,
  Eye,
  ListChecks,
  Repeat,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { PRIORITY_META, TYPE_META, formatLocalDateInput } from "./followup-constants";
import { SnoozeMenu } from "./snooze-menu";

function labelForDayKey(dateKey, sampleDate) {
  if (!sampleDate || Number.isNaN(sampleDate.getTime())) return "Unscheduled";
  if (isPast(sampleDate) && !isToday(sampleDate)) {
    return `${format(sampleDate, "EEE, dd MMM")} · Overdue`;
  }
  if (isToday(sampleDate)) return `Today · ${format(sampleDate, "EEE, dd MMM")}`;
  if (isTomorrow(sampleDate)) return `Tomorrow · ${format(sampleDate, "EEE, dd MMM")}`;
  return format(sampleDate, "EEE, dd MMM yyyy");
}

export function FollowupCalendarView({
  items = [],
  onOpenDetail,
  onComplete,
  onSnooze,
}) {
  const dayGroups = useMemo(() => {
    const groups = new Map();
    const sorted = [...items].sort(
      (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
    );
    for (const item of sorted) {
      const due = item.dueAt ? new Date(item.dueAt) : null;
      const key = due ? formatLocalDateInput(due) : "unscheduled";
      if (!groups.has(key)) {
        groups.set(key, { key, label: labelForDayKey(key, due), items: [] });
      }
      groups.get(key).items.push(item);
    }
    return Array.from(groups.values());
  }, [items]);

  if (dayGroups.length === 0) {
    return (
      <Card className="p-10 text-center text-xs text-muted-foreground">
        No scheduled follow-ups match the current agenda filters.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {dayGroups.map((group) => (
        <div key={group.key} className="grid grid-cols-1 md:grid-cols-[190px_1fr] gap-2.5 items-start">
          <div className="md:sticky md:top-20 rounded-lg border border-border bg-muted/30 px-3 py-2">
            <p className="text-xs font-bold text-foreground">{group.label}</p>
            <p className="text-[11px] text-muted-foreground">
              {group.items.length} follow-up{group.items.length === 1 ? "" : "s"}
            </p>
          </div>

          <div className="space-y-2">
            {group.items.map((item) => {
              const typeMeta = TYPE_META[item.type] || TYPE_META.FOLLOW_UP;
              const TypeIcon = typeMeta.icon;
              const priorityMeta = PRIORITY_META[item.priority] || PRIORITY_META.NORMAL;
              const due = item.dueAt ? new Date(item.dueAt) : null;
              const closed = item.status === "COMPLETED" || item.status === "CANCELLED";
              const overdue = Boolean(due && !closed && isPast(due));

              return (
                <Card
                  key={item.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-border/90 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          overdue ? "text-destructive" : "text-foreground"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {due ? format(due, "hh:mm a") : "--"}
                      </span>
                      <Badge variant="outline" className={`text-[10px] gap-1 ${typeMeta.badgeClass}`}>
                        <TypeIcon className="h-3 w-3" />
                        {typeMeta.label}
                      </Badge>
                      <Badge variant="outline" className={`text-[10px] ${priorityMeta.badgeClass}`}>
                        {priorityMeta.label}
                      </Badge>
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
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="text-left text-sm font-semibold text-foreground hover:text-primary transition-colors block truncate w-full"
                    >
                      {item.title}
                    </button>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      {item.customerName && (
                        <Link
                          href={`/leads/active/${encodeLeadId(item.customerId)}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {item.customerName}
                        </Link>
                      )}
                      {item.userName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {item.userName}
                        </span>
                      )}
                      {item.location && <span className="truncate max-w-56">{item.location}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => onOpenDetail(item)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Button>
                    {!closed && (
                      <>
                        <SnoozeMenu
                          compact
                          onSnooze={(payload) => onSnooze(item.id, payload)}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="default"
                          className="h-7 px-2.5 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => onComplete(item)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Done
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
