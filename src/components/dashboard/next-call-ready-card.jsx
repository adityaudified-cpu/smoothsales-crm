"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Flame,
  MessageCircle,
  PhoneCall,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCallOutcome } from "@/lib/call-outcome-context";
import { encodeLeadId } from "@/lib/lead-id-codec";
import {
  formatINRCompact,
  formatWaitDuration,
  whatsappDirectHref,
} from "@/lib/dashboard-formatters";
import { cn } from "@/lib/utils";

const QUEUE_BADGE_TONE = {
  untouched: "bg-primary/10 text-primary border-primary/20",
  overdue: "bg-destructive/10 text-destructive border-destructive/20",
  due_today: "bg-warning/10 text-warning border-warning/20",
  not_connected: "bg-info/10 text-info border-info/20",
};

export function NextCallReadyCard({
  nextLead = null,
  queueCount = 0,
  loading = false,
  onActionComplete = null,
}) {
  const { openCallOutcomeDrawer } = useCallOutcome();

  const handleDialNow = () => {
    if (!nextLead?.id) return;
    openCallOutcomeDrawer(
      {
        id: nextLead.id,
        lead_name: nextLead.name,
        name: nextLead.name,
        mobile_number: nextLead.phone || "",
        phone: nextLead.phone || "",
        stage: nextLead.stageLabel,
      },
      {
        dial: Boolean(nextLead.phone),
        sourceLabel: "SalesMax Next Call Ready",
        onSaved: () => onActionComplete?.(),
      }
    );
  };

  const leadHref = nextLead?.id ? `/leads/active/${encodeLeadId(nextLead.id)}` : "/leads/active";
  const waUrl = nextLead?.phone ? whatsappDirectHref(nextLead.phone) : null;
  const isHighIntent =
    String(nextLead?.priority || "").toUpperCase() === "HIGH" ||
    String(nextLead?.priority || "") === "4" ||
    String(nextLead?.priority || "") === "5";

  return (
    <Card className="p-5 bg-card border border-border rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Zap className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground tracking-tight truncate">
                Next Call Ready
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums truncate">
                {loading && !nextLead
                  ? "Scanning active queue..."
                  : queueCount > 0
                  ? `${queueCount} prioritized in dialer queue`
                  : "Work queue clear"}
              </p>
            </div>
          </div>

          {queueCount > 0 ? (
            <Link
              href={`/leads/active?queue=${nextLead?.queueId || "untouched"}`}
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-0.5 shrink-0"
            >
              Queue
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          ) : null}
        </div>

        {loading && !nextLead ? (
          <div className="space-y-3 py-1">
            <div className="h-5 w-2/3 rounded bg-muted/50 animate-pulse" />
            <div className="h-4 w-1/2 rounded bg-muted/40 animate-pulse" />
            <div className="h-9 w-full rounded bg-muted/40 animate-pulse" />
          </div>
        ) : !nextLead ? (
          <div className="py-5 text-center space-y-2">
            <CheckCircle2 className="h-6 w-6 text-success mx-auto" />
            <div className="text-xs font-semibold text-foreground">
              All prioritized calls handled
            </div>
            <p className="text-[11px] text-muted-foreground">
              Zero untouched leads or overdue callbacks pending in this scope.
            </p>
            <Button size="sm" variant="outline" asChild className="h-7 text-xs mt-1">
              <Link href="/leads/active">Browse All Leads</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] h-5 px-2 font-semibold",
                  QUEUE_BADGE_TONE[nextLead.queueId] || QUEUE_BADGE_TONE.untouched
                )}
              >
                {nextLead.reason || "Ready to call"}
              </Badge>
              {isHighIntent ? (
                <Badge
                  variant="outline"
                  className="text-[10px] h-5 px-1.5 font-medium bg-success/10 text-success border-success/20 gap-1"
                >
                  <Flame className="h-2.5 w-2.5" />
                  High Intent
                </Badge>
              ) : null}
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={leadHref}
                  className="text-base font-semibold text-foreground hover:text-primary hover:underline truncate"
                >
                  {nextLead.name}
                </Link>
                {Number(nextLead.totalValue || 0) > 0 ? (
                  <span className="text-xs font-mono font-semibold text-foreground tabular-nums shrink-0">
                    {formatINRCompact(nextLead.totalValue)}
                  </span>
                ) : null}
              </div>

              <div className="text-xs text-muted-foreground truncate">
                {[nextLead.company, nextLead.city, nextLead.sourceLabel]
                  .filter(Boolean)
                  .join(" · ") || "Inbound inquiry"}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground font-mono tabular-nums pt-0.5">
                {nextLead.phone ? <span>{nextLead.phone}</span> : null}
                <span>Stage: {nextLead.stageLabel || nextLead.stage}</span>
                {nextLead.waitMinutes > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatWaitDuration(nextLead.waitMinutes)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>

      {nextLead ? (
        <div className="pt-3 mt-4 border-t border-border flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={handleDialNow}
            className="h-8 flex-1 text-xs gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Call &amp; Log Outcome
          </Button>
          {waUrl ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              asChild
              className="h-8 text-xs gap-1 px-2.5"
              title="Open WhatsApp chat"
            >
              <a href={waUrl} target="_blank" rel="noreferrer">
                <MessageCircle className="h-3.5 w-3.5 text-success" />
                <span className="hidden sm:inline">WA</span>
              </a>
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            asChild
            className="h-8 text-xs px-2.5 text-muted-foreground hover:text-foreground"
          >
            <Link href={leadHref}>Details</Link>
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
