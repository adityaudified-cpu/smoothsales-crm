"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import {
  Activity,
  ArrowRight,
  Clock,
  FileText,
  MessageCircle,
  PhoneCall,
  Sparkles,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { id: "ALL", label: "All" },
  { id: "CALL", label: "Calls" },
  { id: "WHATSAPP", label: "WhatsApp" },
  { id: "PIPELINE", label: "Pipeline" },
  { id: "NOTE", label: "Notes" },
];

const CATEGORY_ICON = {
  CALL: { icon: PhoneCall, tone: "bg-success/10 text-success" },
  WHATSAPP: { icon: MessageCircle, tone: "bg-info/10 text-info" },
  PIPELINE: { icon: Sparkles, tone: "bg-primary/10 text-primary" },
  NOTE: { icon: FileText, tone: "bg-muted text-muted-foreground" },
  DEFAULT: { icon: Zap, tone: "bg-muted text-muted-foreground" },
};

const MAX_VISIBLE = 8;

function matchesCategory(item, category) {
  const cat = String(item.category || "").toUpperCase();
  if (cat) return cat === category;
  const t = String(item.type || "").toLowerCase();
  if (category === "CALL") return t.includes("call") || t.includes("disposition");
  if (category === "WHATSAPP") return t.includes("whatsapp");
  if (category === "NOTE") return t.includes("note");
  return !t.includes("call") && !t.includes("disposition") && !t.includes("whatsapp") && !t.includes("note");
}

export function RecentActivityCard({ activities = [], loading = false }) {
  const [category, setCategory] = useState("ALL");

  const visible = useMemo(() => {
    if (category === "ALL") return activities;
    return activities.filter((item) => matchesCategory(item, category));
  }, [activities, category]);

  const totalCount = activities.length;

  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground tracking-tight">
                Live Workspace Activity Stream
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Calls, WhatsApp conversations, follow-ups, and stage transitions
              </p>
            </div>
            {totalCount > 0 && (
              <Badge variant="secondary" className="text-[10px] h-5 px-1.5 tabular-nums shrink-0">
                {totalCount}
              </Badge>
            )}
          </div>

          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 text-xs">
            {CATEGORIES.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors",
                  category === tab.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading && activities.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-11 rounded-md bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
            <Activity className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-foreground">
              {category === "ALL"
                ? "No recent activities logged yet"
                : `No ${category.toLowerCase()} activities in recent logs`}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Calls, WhatsApp conversations, and stage movements stream here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/70 text-xs">
            {visible.slice(0, MAX_VISIBLE).map((event) => {
              const catKey = String(event.category || "").toUpperCase();
              const catMeta = CATEGORY_ICON[catKey] || CATEGORY_ICON.DEFAULT;
              const Icon = catMeta.icon;
              const leadHref = event.customerId
                ? `/leads/active/${encodeLeadId(event.customerId)}`
                : null;

              return (
                <div
                  key={event.id}
                  className="py-2.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0 hover:bg-muted/25 transition-colors px-1.5 -mx-1.5 rounded-md"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                        catMeta.tone
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-medium text-foreground truncate">
                        {event.message || event.type}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {event.customerName ? (
                          leadHref ? (
                            <Link
                              href={leadHref}
                              className="font-semibold text-foreground hover:text-primary hover:underline"
                            >
                              {event.customerName}
                            </Link>
                          ) : (
                            <strong className="text-foreground font-semibold">
                              {event.customerName}
                            </strong>
                          )
                        ) : null}
                        {event.performedByName
                          ? `${event.customerName ? " · " : ""}by ${event.performedByName}`
                          : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums shrink-0 whitespace-nowrap">
                    <Clock className="h-3 w-3" />
                    <span>
                      {(() => {
                        if (!event.ts) return "Just now";
                        const d = new Date(event.ts);
                        return isNaN(d.getTime())
                          ? "Just now"
                          : formatDistanceToNowStrict(d, { addSuffix: true });
                      })()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link
          href="/leads/worked"
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          Call &amp; Disposition History
        </Link>
        <Link
          href="/activity-log"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          View Full Activity Log
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
