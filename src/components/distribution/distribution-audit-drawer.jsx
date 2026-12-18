"use client";

import React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { History, Clock, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function DistributionAuditDrawer({
  open = false,
  onOpenChange = () => {},
  auditLogs = [],
}) {
  const handleExportLogs = () => {
    const headers = ["Time", "Action", "Type"];
    const rows = auditLogs.map((l) => [
      `"${l.timestamp || ""}"`,
      `"${l.matchedRuleName || ""}"`,
      `"${l.isAuto ? "Auto-assigned" : "Manual"}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `lead_assignment_log_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="p-4 border-b border-border bg-muted/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <History className="h-4 w-4" />
              </div>
              <div>
                <SheetTitle className="text-sm font-bold text-foreground">
                  Activity Log
                </SheetTitle>
                <SheetDescription className="text-[11px] text-muted-foreground">
                  Every lead assignment action — automatic and manual.
                </SheetDescription>
              </div>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={handleExportLogs}
              disabled={auditLogs.length === 0}
              className="h-7 text-[10px] gap-1"
            >
              <Download className="h-3 w-3" />
              <span>Export</span>
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {auditLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <History className="h-8 w-8 text-muted-foreground/30 mb-3" />
              <p className="text-xs font-semibold text-foreground">No activity yet</p>
              <p className="text-[11px] text-muted-foreground mt-1 max-w-xs">
                Actions like assigning or reassigning leads will appear here.
              </p>
            </div>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3 hover:border-border/80 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground leading-snug">
                    {log.matchedRuleName}
                  </p>
                  <span className="text-[10px] text-muted-foreground whitespace-nowrap flex items-center gap-1 shrink-0">
                    <Clock className="h-3 w-3" />
                    {log.timestamp}
                  </span>
                </div>

                <div className="flex items-center pt-1.5 border-t border-border/50">
                  <span
                    className={cn(
                      "ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium border",
                      log.isAuto
                        ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                        : "bg-muted border-border text-muted-foreground"
                    )}
                  >
                    {log.isAuto ? "⚡ Auto-assigned" : "✏️ Manual"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
