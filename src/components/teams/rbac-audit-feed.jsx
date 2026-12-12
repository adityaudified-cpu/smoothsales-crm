"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Activity, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search } from "lucide-react";
import { rbacAuditApi } from "@/lib/api/users";
import { formatRelativeTime } from "./team-ui-helpers";

const ALL_SENTINEL = "__all__";

const TARGET_BADGE = {
  USER: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  TEAM: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  ROLE: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  POLICY: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
  INVITE: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
};

export function RbacAuditFeed({ defaultTargetType = ALL_SENTINEL, allowedTargets }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [targetType, setTargetType] = useState(defaultTargetType);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await rbacAuditApi.list({
        targetType: targetType !== ALL_SENTINEL ? targetType : undefined,
        q: search.trim() || undefined,
        page,
        size: 15,
      });
      setItems(res.items || []);
      setTotalPages(Math.max(1, res.totalPages || 1));
      setTotal(res.total || 0);
    } catch (err) {
      setError(err?.message || "Could not load audit trail.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [targetType, search, page]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 180);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  const targetChoices = allowedTargets || ["USER", "TEAM", "INVITE", "ROLE", "POLICY"];

  return (
    <div className="space-y-4">
      <search className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            aria-label="Search audit events"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search actor, target, action, or summary..."
            className="h-9 pl-8 text-xs bg-card"
          />
        </div>

        <Select
          value={targetType}
          onValueChange={(v) => {
            setTargetType(v);
            setPage(0);
          }}
        >
          <SelectTrigger aria-label="Filter by audit category" className="h-9 w-[165px] text-xs bg-card">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SENTINEL} className="text-xs">All Categories</SelectItem>
            {targetChoices.map((t) => (
              <SelectItem key={t} value={t} className="text-xs">
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button type="button" variant="outline" size="sm" onClick={loadLogs} disabled={loading} className="h-9 gap-1.5 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </search>

      <Card className="border border-border bg-card overflow-hidden">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading audit events...
          </div>
        ) : error ? (
          <div className="py-10 px-4 text-center text-xs text-muted-foreground">{error}</div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <Activity className="h-6 w-6 text-muted-foreground mx-auto opacity-60" />
            <p className="text-xs font-semibold text-foreground">No audit events found</p>
            <p className="text-[11px] text-muted-foreground">
              Team, user, role, and policy mutations are recorded here automatically.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((ev) => (
              <li key={ev.id} className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-muted/25 transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                        TARGET_BADGE[ev.targetType] || "bg-muted text-muted-foreground border-border"
                      }`}
                    >
                      {ev.targetType}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {ev.action}
                    </Badge>
                    {ev.targetName && (
                      <span className="text-xs font-semibold text-foreground truncate">{ev.targetName}</span>
                    )}
                  </div>
                  <p className="text-xs text-foreground/90">{ev.summary}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Performed by <span className="font-medium text-foreground">{ev.actorName || "System"}</span>
                    {ev.actorEmail ? ` (${ev.actorEmail})` : ""}
                  </p>
                </div>

                <div className="text-[11px] text-muted-foreground shrink-0 sm:text-right tabular">
                  <div title={ev.createdAt}>{formatRelativeTime(ev.createdAt)}</div>
                  <div className="text-[10px] opacity-75">
                    {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {total > 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="tabular">
            Showing page {page + 1} of {totalPages} ({total} total events)
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
