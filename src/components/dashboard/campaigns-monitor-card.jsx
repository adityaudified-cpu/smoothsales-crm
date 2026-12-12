"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, PhoneCall, Radio } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const STATUS_STYLES = {
  RUNNING: "bg-success/10 text-success border-success/20",
  SCHEDULED: "bg-info/10 text-info border-info/20",
  PAUSED: "bg-warning/10 text-warning border-warning/20",
  DRAFT: "bg-muted text-muted-foreground border-border",
};

export function CampaignsMonitorCard({ campaigns = [], loading = false }) {
  return (
    <Card className="p-5 bg-card border border-border shadow-none rounded-xl flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground tracking-tight">
              Active Campaigns
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {campaigns.length} calling &amp; WhatsApp broadcasts in flight
            </p>
          </div>
          <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Radio className="h-3.5 w-3.5" />
          </span>
        </div>

        {loading && campaigns.length === 0 ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-14 rounded-lg bg-muted/40 animate-pulse" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background/50 p-6 text-center space-y-1.5">
            <Radio className="h-5 w-5 text-muted-foreground mx-auto" />
            <p className="text-xs font-semibold text-foreground">No active campaigns right now</p>
            <p className="text-[11px] text-muted-foreground">
              Launch a WhatsApp broadcast or calling campaign to automate outreach at scale.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/70">
            {campaigns.slice(0, 4).map((campaign) => {
              const total = Number(campaign.totalCount || 0);
              const sent = Number(campaign.sentCount || 0);
              const pct = total > 0 ? Math.min(100, Math.round((sent * 100) / total)) : 0;
              const isCalling = campaign.type === "CALLING";
              const href = isCalling
                ? "/telephony"
                : `/whatsapp/campaigns/${campaign.id}`;

              return (
                <Link
                  key={campaign.id}
                  href={href}
                  className="block py-3 first:pt-0 last:pb-0 hover:bg-muted/30 px-1.5 -mx-1.5 rounded-md transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        {isCalling ? (
                          <PhoneCall className="h-3.5 w-3.5" />
                        ) : (
                          <MessageCircle className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <span className="text-xs font-semibold text-foreground truncate">
                        {campaign.name}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] h-5 px-1.5 font-medium shrink-0",
                        STATUS_STYLES[campaign.status] || STATUS_STYLES.DRAFT
                      )}
                    >
                      {campaign.status}
                    </Badge>
                  </div>

                  <div className="space-y-1 pl-8">
                    <Progress value={pct} className="h-1.5 bg-muted" />
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono tabular-nums">
                      <span>
                        {sent} / {total} {isCalling ? "dialed" : "sent"}
                      </span>
                      <span>
                        {isCalling
                          ? `${campaign.connectedCount ?? 0} connected`
                          : `${campaign.deliveredCount ?? 0} deliv · ${campaign.readCount ?? 0} read`}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-border flex items-center justify-between text-xs">
        <Link href="/telephony" className="text-muted-foreground hover:text-foreground transition-colors">
          Call Campaigns
        </Link>
        <Link
          href="/whatsapp/campaigns"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          WhatsApp Broadcasts
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </Card>
  );
}
