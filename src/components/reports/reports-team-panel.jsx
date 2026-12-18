"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarClock,
  Clock,
  Download,
  Radio,
  Search,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ReportPanel } from "./reports-breakdown-charts";
import { downloadRowsAsCsv, fmtCurrency, fmtDur, fmtN } from "./reports-formatters";

const AVATAR_COLORS = [
  "bg-blue-500/20 text-blue-700 dark:text-blue-300",
  "bg-violet-500/20 text-violet-700 dark:text-violet-300",
  "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
  "bg-amber-500/20 text-amber-700 dark:text-amber-300",
  "bg-rose-500/20 text-rose-700 dark:text-rose-300",
  "bg-cyan-500/20 text-cyan-700 dark:text-cyan-300",
  "bg-orange-500/20 text-orange-700 dark:text-orange-300",
  "bg-pink-500/20 text-pink-700 dark:text-pink-300",
];

function avatarColor(name) {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

// Columns used for CSV export only (excludes _winBar visual column)
const CSV_COLS = [
  { key: "name", label: "User" },
  { key: "role", label: "Role" },
  { key: "totalLeads", label: "Total" },
  { key: "newCount", label: "New" },
  { key: "openCount", label: "Open" },
  { key: "wonCount", label: "Won" },
  { key: "lostCount", label: "Lost" },
  { key: "winRatePct", label: "Win %", suffix: "%" },
  { key: "callsHandled", label: "Calls" },
  { key: "callsConnected", label: "Connected" },
  { key: "connectRatePct", label: "Conn %", suffix: "%" },
  { key: "talkTimeSeconds", label: "Talk Time", fmt: "dur" },
  { key: "avgCallSeconds", label: "Avg Call", fmt: "dur" },
  { key: "dealValue", label: "Pipeline", fmt: "currency" },
];

export function ReportsTeamPanel({
  byUser = [],
  liveFollowups = [],
  currency = "INR",
  selectedUserIds = [],
  onFilterUser,
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "totalLeads", dir: "desc" });

  const toggleSort = (key) => {
    if (key === "_winBar") return;
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" || key === "role" ? "asc" : "desc" }
    );
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? byUser.filter(
          (u) =>
            String(u.name || "").toLowerCase().includes(q) ||
            String(u.role || "").toLowerCase().includes(q)
        )
      : byUser;

    return [...filtered].sort((a, b) => {
      if (a.unassigned !== b.unassigned) return a.unassigned ? 1 : -1;
      const av = a[sort.key];
      const bv = b[sort.key];
      const cmp =
        typeof av === "string"
          ? String(av || "").localeCompare(String(bv || ""))
          : (Number(av) || 0) - (Number(bv) || 0);
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [byUser, search, sort]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        totalLeads: acc.totalLeads + (r.totalLeads || 0),
        newCount: acc.newCount + (r.newCount || 0),
        openCount: acc.openCount + (r.openCount || 0),
        wonCount: acc.wonCount + (r.wonCount || 0),
        lostCount: acc.lostCount + (r.lostCount || 0),
        callsHandled: acc.callsHandled + (r.callsHandled || 0),
        callsConnected: acc.callsConnected + (r.callsConnected || 0),
        talkTimeSeconds: acc.talkTimeSeconds + (r.talkTimeSeconds || 0),
        dealValue: acc.dealValue + (r.dealValue || 0),
      }),
      {
        totalLeads: 0,
        newCount: 0,
        openCount: 0,
        wonCount: 0,
        lostCount: 0,
        callsHandled: 0,
        callsConnected: 0,
        talkTimeSeconds: 0,
        dealValue: 0,
      }
    );
  }, [rows]);

  const totalWinPct = totals.totalLeads > 0 ? Math.round((totals.wonCount * 100) / totals.totalLeads) : 0;
  const totalConnPct = totals.callsHandled > 0 ? Math.round((totals.callsConnected * 100) / totals.callsHandled) : 0;
  const totalAvgCall =
    totals.callsConnected > 0
      ? Math.round(totals.talkTimeSeconds / totals.callsConnected)
      : totals.callsHandled > 0
      ? Math.round(totals.talkTimeSeconds / totals.callsHandled)
      : 0;

  const liveTotals = useMemo(
    () =>
      liveFollowups.reduce(
        (acc, f) => ({
          overdue: acc.overdue + (f.overdue || 0),
          dueToday: acc.dueToday + (f.dueToday || 0),
          upcoming: acc.upcoming + (f.upcoming || 0),
          snoozed: acc.snoozed + (f.snoozed || 0),
          totalOpen: acc.totalOpen + (f.totalOpen || 0),
        }),
        { overdue: 0, dueToday: 0, upcoming: 0, snoozed: 0, totalOpen: 0 }
      ),
    [liveFollowups]
  );

  const exportUsersCsv = () => {
    downloadRowsAsCsv(
      "report_by_user",
      CSV_COLS.map((c) => c.label),
      rows.map((r) =>
        CSV_COLS.map((c) => {
          if (c.fmt === "dur") return fmtDur(r[c.key]);
          if (c.fmt === "currency") return r[c.key] || 0;
          return c.suffix ? `${r[c.key] ?? 0}${c.suffix}` : r[c.key] ?? "";
        })
      )
    );
  };

  // Table display columns (includes _winBar visual)
  const TABLE_COLS = [
    { key: "name", label: "User", align: "left" },
    { key: "role", label: "Role", align: "left" },
    { key: "totalLeads", label: "Total" },
    { key: "newCount", label: "New" },
    { key: "openCount", label: "Open" },
    { key: "wonCount", label: "Won" },
    { key: "lostCount", label: "Lost" },
    { key: "winRatePct", label: "Win %" },
    { key: "_winBar", label: "", align: "left", noSort: true },
    { key: "callsHandled", label: "Calls" },
    { key: "callsConnected", label: "Connected" },
    { key: "connectRatePct", label: "Conn %" },
    { key: "talkTimeSeconds", label: "Talk Time" },
    { key: "avgCallSeconds", label: "Avg Call" },
    { key: "dealValue", label: "Pipeline" },
  ];

  return (
    <div className="space-y-4">
      {/* Peer Card 1: By User Performance Scorecard */}
      <ReportPanel
        icon={Users}
        title="By User"
        subtitle="Full lead lifecycle + call outcomes per rep (includes Unassigned leads so totals reconcile)"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter user or role..."
                className="h-7 pl-8 w-44 text-xs bg-background"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportUsersCsv}
              disabled={rows.length === 0}
              className="h-7 px-2.5 text-xs gap-1"
            >
              <Download className="h-3 w-3" />
              CSV
            </Button>
          </div>
        }
      >
        {rows.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            No team activity matches the active filters.
          </p>
        ) : (
          <div className="-mx-4 -mb-4 overflow-x-auto">
            <table className="w-full min-w-[1020px] border-collapse text-xs">
              <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  {TABLE_COLS.map((col) => {
                    const active = sort.key === col.key;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        className={cn(
                          "px-3 py-2.5 font-semibold whitespace-nowrap",
                          col.align === "left" ? "text-left" : "text-right"
                        )}
                      >
                        {col.noSort ? null : (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.key)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              active && "text-foreground"
                            )}
                          >
                            {col.label}
                            {active &&
                              (sort.dir === "asc" ? (
                                <ArrowUp className="h-3 w-3" />
                              ) : (
                                <ArrowDown className="h-3 w-3" />
                              ))}
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {rows.map((row) => {
                  const isFiltered = row.userId && selectedUserIds.includes(row.userId);
                  return (
                    <tr
                      key={row.userId || "unassigned"}
                      onClick={() => row.userId && onFilterUser?.(row.userId)}
                      className={cn(
                        "h-11 transition-colors",
                        row.userId && onFilterUser && "cursor-pointer hover:bg-muted/40",
                        row.unassigned && "bg-muted/20",
                        isFiltered && "bg-accent/50"
                      )}
                    >
                      <td className="px-3 py-2 text-left whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="h-6 w-6 border border-border shrink-0">
                            <AvatarFallback
                              className={cn(
                                "text-[10px] font-semibold",
                                row.unassigned ? "bg-muted text-muted-foreground" : avatarColor(row.name)
                              )}
                            >
                              {row.initials || "U"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">{row.name}</div>
                            {row.designation && (
                              <div className="text-[10px] text-muted-foreground truncate">{row.designation}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-left whitespace-nowrap">
                        <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0">
                          {String(row.role || "AGENT").replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-foreground">
                        {fmtN(row.totalLeads)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                        {fmtN(row.newCount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {fmtN(row.openCount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-success">
                        {fmtN(row.wonCount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-destructive">
                        {fmtN(row.lostCount)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                        {row.winRatePct}%
                      </td>
                      <td className="px-3 py-2 w-20">
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${Math.min(100, row.winRatePct || 0)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                        {fmtN(row.callsHandled)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                        {fmtN(row.callsConnected)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                        {row.connectRatePct}%
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground whitespace-nowrap">
                        {fmtDur(row.talkTimeSeconds)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground whitespace-nowrap">
                        {fmtDur(row.avgCallSeconds)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground whitespace-nowrap">
                        {fmtCurrency(row.dealValue, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-border bg-secondary/70 font-semibold text-foreground">
                <tr>
                  <td className="px-3 py-2.5 text-left">Total ({rows.length} rows)</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.totalLeads)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.newCount)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.openCount)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-success">{fmtN(totals.wonCount)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-destructive">{fmtN(totals.lostCount)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{totalWinPct}%</td>
                  <td className="px-3 py-2.5" />{/* _winBar visual column */}
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.callsHandled)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(totals.callsConnected)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{totalConnPct}%</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtDur(totals.talkTimeSeconds)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtDur(totalAvgCall)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtCurrency(totals.dealValue, currency)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ReportPanel>

      {/* Peer Card 2: Follow-ups by Caller — Live */}
      <ReportPanel
        icon={CalendarClock}
        title="Follow-ups by Caller — Live"
        subtitle="Real-time open callback & task queue across callers"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 text-[11px] font-medium bg-info/10 text-info border-info/30">
              <Radio className="h-3 w-3" />
              Live snapshot · Ignores date range
            </Badge>
            <Button asChild size="sm" variant="outline" className="h-7 px-2.5 text-xs gap-1">
              <Link href="/activities?bucket=overdue">
                Open Queue
                <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </div>
        }
      >
        {liveFollowups.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            All open follow-ups are cleared for the visible team.
          </p>
        ) : (
          <div className="-mx-4 -mb-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-xs">
              <thead className="border-b border-border bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-left font-semibold">Caller</th>
                  <th scope="col" className="px-3 py-2.5 text-left font-semibold">Role</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    <span className="inline-flex items-center gap-1 text-destructive">
                      <AlertTriangle className="h-3 w-3" />
                      Overdue
                    </span>
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                    <span className="inline-flex items-center gap-1 text-warning">
                      <Clock className="h-3 w-3" />
                      Due Today
                    </span>
                  </th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Upcoming</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Snoozed</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">Total Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {liveFollowups.map((row) => (
                  <tr key={row.userId} className="h-11 hover:bg-muted/35 transition-colors">
                    <td className="px-4 py-2 font-semibold text-foreground whitespace-nowrap">{row.name}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0">
                        {String(row.role || "AGENT").replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {row.overdue > 0 ? (
                        <span className="inline-flex items-center justify-center rounded-md bg-destructive/10 text-destructive font-bold px-2 py-0.5">
                          {fmtN(row.overdue)}
                        </span>
                      ) : (
                        <span className="text-foreground/70">0</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {row.dueToday > 0 ? (
                        <span className="inline-flex items-center justify-center rounded-md bg-warning/15 text-warning font-semibold px-2 py-0.5">
                          {fmtN(row.dueToday)}
                        </span>
                      ) : (
                        <span className="text-foreground/70">0</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-foreground">
                      {fmtN(row.upcoming)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                      {fmtN(row.snoozed)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-bold tabular-nums text-foreground">
                      {fmtN(row.totalOpen)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-secondary/70 font-semibold text-foreground">
                <tr>
                  <td className="px-4 py-2.5 text-left">Live Queue Total</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-destructive">{fmtN(liveTotals.overdue)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-warning">{fmtN(liveTotals.dueToday)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(liveTotals.upcoming)}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{fmtN(liveTotals.snoozed)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{fmtN(liveTotals.totalOpen)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </ReportPanel>
    </div>
  );
}
