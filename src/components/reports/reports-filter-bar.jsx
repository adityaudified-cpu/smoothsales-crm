"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
  Calendar,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Filter,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { fmtN } from "./reports-formatters";

export const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7d" },
  { id: "30d", label: "Last 30d" },
  { id: "90d", label: "Last 90d" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "all", label: "All time" },
  { id: "custom", label: "Custom" },
];

const SERVER_EXPORTS = [
  { type: "CUSTOMER", label: "All Leads (Server CSV)" },
  { type: "CALL", label: "Call Log (Server CSV)" },
  { type: "TEAM", label: "Team Roster (Server CSV)" },
];

const RULE_OPERATORS = [
  { id: "equals", label: "Equals" },
  { id: "not_equals", label: "Not equals" },
  { id: "contains", label: "Contains" },
  { id: "gt", label: "Greater than" },
  { id: "lt", label: "Less than" },
  { id: "is_not_empty", label: "Has value" },
  { id: "is_empty", label: "Is empty" },
];

function MultiSelectPopover({
  label,
  options = [],
  selected = [],
  onChange,
  searchable = false,
  extraToggle = null,
  widthClass = "w-64",
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    if (!q.trim()) return options;
    const term = q.trim().toLowerCase();
    return options.filter((o) => String(o.label || "").toLowerCase().includes(term));
  }, [options, q]);

  const toggle = (key) => {
    const exists = selected.includes(key);
    onChange(exists ? selected.filter((item) => item !== key) : [...selected, key]);
  };

  const activeCount = selected.length + (extraToggle?.checked ? 1 : 0);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(
            "h-8 px-2.5 text-xs font-medium justify-between gap-1.5 bg-background",
            activeCount > 0 && "border-primary/50 bg-accent/50 text-accent-foreground"
          )}
        >
          <span className="truncate max-w-[140px]">
            {label}
            {activeCount > 0 ? `: ${activeCount}` : ""}
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn("p-2", widthClass)}>
        {searchable && (
          <div className="relative mb-2">
            <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Filter ${label.toLowerCase()}...`}
              className="h-7 pl-7 text-xs"
            />
          </div>
        )}
        {extraToggle && (
          <label className="flex items-center gap-2 px-2 py-1.5 mb-1 rounded hover:bg-muted/60 cursor-pointer text-xs border-b border-border pb-2">
            <Checkbox
              checked={Boolean(extraToggle.checked)}
              onCheckedChange={(v) => extraToggle.onChange(Boolean(v))}
            />
            <span className="font-medium text-foreground">{extraToggle.label}</span>
          </label>
        )}
        <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
          {filtered.length === 0 ? (
            <div className="py-4 text-center text-xs text-muted-foreground">No matching options</div>
          ) : (
            filtered.map((opt) => {
              const checked = selected.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggle(opt.key)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors",
                    checked ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted/60 text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border",
                        checked ? "bg-primary border-primary text-primary-foreground" : "border-input"
                      )}
                    >
                      {checked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {typeof opt.count === "number" && (
                    <span className="text-[11px] font-mono text-muted-foreground tabular-nums shrink-0">
                      {fmtN(opt.count)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
        {activeCount > 0 && (
          <div className="pt-2 mt-1.5 border-t border-border flex justify-between items-center">
            <button
              type="button"
              onClick={() => {
                onChange([]);
                extraToggle?.onChange(false);
              }}
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              Clear selection
            </button>
            <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function ReportsFilterBar({
  filters,
  filterOptions,
  meta,
  onPatchFilters,
  onResetFilters,
  onSaveDefault,
  hasSavedDefault,
  onExportExcel,
  onExportFilteredCsv,
  onExportServerCsv,
  exporting,
  loading,
}) {
  const [searchDraft, setSearchDraft] = useState(filters.search || "");
  const [ruleOpen, setRuleOpen] = useState(false);
  const [ruleDraft, setRuleDraft] = useState({ field: "city", operator: "contains", value: "" });

  useEffect(() => {
    setSearchDraft(filters.search || "");
  }, [filters.search]);

  const users = useMemo(
    () => (filterOptions?.users || []).map((u) => ({ key: u.id, label: u.name })),
    [filterOptions?.users]
  );
  const stages = filterOptions?.stages || [];
  const sources = filterOptions?.sources || [];
  const products = filterOptions?.products || [];
  const teams = filterOptions?.teams || [];
  const roles = filterOptions?.roles || [];
  const statuses = filterOptions?.statuses || [];
  const ruleDimensions = useMemo(() => {
    const dims = filterOptions?.matrixDimensions || [];
    return [
      ...dims,
      { key: "dealValue", label: "Deal Value (₹)" },
      { key: "totalCalls", label: "Total Calls" },
    ];
  }, [filterOptions?.matrixDimensions]);

  const activeRuleCount = (filters.rules || []).length;
  const hasAnyFacetFilter = Boolean(
    filters.userIds?.length ||
      filters.unassignedOnly ||
      (filters.role && filters.role !== "ALL") ||
      (filters.status && filters.status !== "ALL") ||
      filters.stages?.length ||
      filters.products?.length ||
      filters.sources?.length ||
      filters.teamIds?.length ||
      (filters.qualifiedMode && filters.qualifiedMode !== "all") ||
      filters.search ||
      activeRuleCount > 0
  );

  const commitSearch = (e) => {
    e?.preventDefault();
    onPatchFilters({ search: searchDraft.trim() });
  };

  const addRule = () => {
    const needsValue = !["is_empty", "is_not_empty"].includes(ruleDraft.operator);
    if (needsValue && !ruleDraft.value.trim()) return;
    const next = [...(filters.rules || []), { ...ruleDraft, value: ruleDraft.value.trim() }];
    onPatchFilters({ rules: next });
    setRuleDraft({ field: ruleDraft.field, operator: "contains", value: "" });
    setRuleOpen(false);
  };

  const removeRule = (idx) => {
    const next = (filters.rules || []).filter((_, i) => i !== idx);
    onPatchFilters({ rules: next });
  };

  return (
    <section
      aria-label="Report filters and actions"
      className="rounded-lg border border-border bg-card p-2.5 sm:p-3 space-y-2"
    >
      {/* Tier 1: Date Presets, Custom Range, Scope & Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div
            role="radiogroup"
            aria-label="Date range presets"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1"
          >
            {DATE_PRESETS.map((p) => {
              const active = filters.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    onPatchFilters(
                      p.id === "custom"
                        ? {
                            preset: "custom",
                            from: filters.from || meta?.fromDate || "",
                            to: filters.to || meta?.toDate || "",
                          }
                        : { preset: p.id }
                    )
                  }
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 h-8">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <input
              type="date"
              aria-label="From date"
              value={filters.preset === "custom" ? filters.from || "" : meta?.fromDate || ""}
              onChange={(e) =>
                onPatchFilters({
                  preset: "custom",
                  from: e.target.value,
                  to: filters.to || meta?.toDate || e.target.value,
                })
              }
              className="bg-transparent text-xs font-mono text-foreground focus:outline-none w-[114px]"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <input
              type="date"
              aria-label="To date"
              value={filters.preset === "custom" ? filters.to || "" : meta?.toDate || ""}
              onChange={(e) =>
                onPatchFilters({
                  preset: "custom",
                  from: filters.from || meta?.fromDate || e.target.value,
                  to: e.target.value,
                })
              }
              className="bg-transparent text-xs font-mono text-foreground focus:outline-none w-[114px]"
            />
          </div>

          {meta?.canSwitchToTeam !== false && (
            <div
              role="group"
              aria-label="Report visibility scope"
              className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 h-8"
            >
              {[
                { id: "team", label: "Team" },
                { id: "my", label: "My" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onPatchFilters({ scope: opt.id })}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                    filters.scope === opt.id
                      ? "bg-accent text-accent-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions: Save Default, Reset, Export Excel, Export CSV */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSaveDefault}
            className="h-8 gap-1.5 text-xs"
            title="Save current filters as your default report view"
          >
            <BookmarkCheck className={cn("h-3.5 w-3.5", hasSavedDefault ? "text-primary" : "text-muted-foreground")} />
            <span>{hasSavedDefault ? "Saved default" : "Save default"}</span>
          </Button>

          {hasAnyFacetFilter && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchDraft("");
                onResetFilters();
              }}
              className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onExportExcel}
            disabled={loading}
            className="h-8 gap-1.5 text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
            Export Excel
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={Boolean(exporting)}
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? "Exporting..." : "CSV"}
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel className="text-xs">Filtered Report Snapshots</DropdownMenuLabel>
              <DropdownMenuItem onSelect={onExportFilteredCsv}>
                User Scorecard (Filtered CSV)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs">Full Database Exports</DropdownMenuLabel>
              {SERVER_EXPORTS.map((opt) => (
                <DropdownMenuItem key={opt.type} onSelect={() => onExportServerCsv(opt)}>
                  {opt.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Tier 2: Uniform Filter Controls + Search + Rule Builder */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-border/80">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mr-0.5">
          <SlidersHorizontal className="h-3 w-3" />
          Filters
        </span>

        <MultiSelectPopover
          label="Users"
          options={users}
          selected={filters.userIds || []}
          onChange={(userIds) => onPatchFilters({ userIds })}
          searchable
          extraToggle={{
            label: "Unassigned leads only",
            checked: Boolean(filters.unassignedOnly),
            onChange: (unassignedOnly) => onPatchFilters({ unassignedOnly }),
          }}
        />

        <Select value={filters.role || "ALL"} onValueChange={(role) => onPatchFilters({ role })}>
          <SelectTrigger className="h-8 w-auto min-w-[120px] text-xs bg-background gap-1.5">
            <SelectValue placeholder="Any role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any role</SelectItem>
            {roles.filter(Boolean).map((r) => (
              <SelectItem key={r} value={r}>
                {r.replace(/_/g, " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.status || "ALL"} onValueChange={(status) => onPatchFilters({ status })}>
          <SelectTrigger className="h-8 w-auto min-w-[125px] text-xs bg-background gap-1.5">
            <SelectValue placeholder="Any status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any status</SelectItem>
            {statuses.filter(Boolean).map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <MultiSelectPopover
          label="Stage"
          options={stages}
          selected={filters.stages || []}
          onChange={(stagesNext) => onPatchFilters({ stages: stagesNext })}
        />

        <MultiSelectPopover
          label="Product"
          options={products}
          selected={filters.products || []}
          onChange={(productsNext) => onPatchFilters({ products: productsNext })}
          searchable
        />

        <MultiSelectPopover
          label="Source"
          options={sources}
          selected={filters.sources || []}
          onChange={(sourcesNext) => onPatchFilters({ sources: sourcesNext })}
          searchable
        />

        {teams.length > 0 && (
          <MultiSelectPopover
            label="Team"
            options={teams}
            selected={filters.teamIds || []}
            onChange={(teamIds) => onPatchFilters({ teamIds })}
          />
        )}

        <Select
          value={filters.qualifiedMode || "all"}
          onValueChange={(qualifiedMode) => onPatchFilters({ qualifiedMode })}
        >
          <SelectTrigger className="h-8 w-auto min-w-[138px] text-xs bg-background gap-1.5">
            <SelectValue placeholder="Any qualified" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any qualification</SelectItem>
            <SelectItem value="qualified_only">Qualified+ only</SelectItem>
            <SelectItem value="unqualified_only">Pre-qualified only</SelectItem>
          </SelectContent>
        </Select>

        {/* Keyword / Tag Search */}
        <form onSubmit={commitSearch} className="flex items-center gap-1.5 flex-1 min-w-[190px] max-w-xs">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search tag, city, campaign, field..."
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {(searchDraft || filters.search) && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchDraft("");
                  if (filters.search) onPatchFilters({ search: "" });
                }}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button type="submit" size="sm" className="h-8 px-3 text-xs">
            Apply
          </Button>
        </form>

        {/* + Filter Rule */}
        <Popover open={ruleOpen} onOpenChange={setRuleOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-8 gap-1 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Filter rule
              {activeRuleCount > 0 && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px] font-mono">
                  {activeRuleCount}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 space-y-3 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-primary" />
                Add dynamic filter rule
              </span>
            </div>
            <div className="space-y-2">
              <Select
                value={ruleDraft.field}
                onValueChange={(field) => setRuleDraft((d) => ({ ...d, field }))}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Field" />
                </SelectTrigger>
                <SelectContent>
                  {ruleDimensions.map((dim) => (
                    <SelectItem key={dim.key} value={dim.key}>
                      {dim.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={ruleDraft.operator}
                onValueChange={(operator) => setRuleDraft((d) => ({ ...d, operator }))}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Operator" />
                </SelectTrigger>
                <SelectContent>
                  {RULE_OPERATORS.map((op) => (
                    <SelectItem key={op.id} value={op.id}>
                      {op.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!["is_empty", "is_not_empty"].includes(ruleDraft.operator) && (
                <Input
                  value={ruleDraft.value}
                  onChange={(e) => setRuleDraft((d) => ({ ...d, value: e.target.value }))}
                  placeholder="Enter match value..."
                  className="h-8 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addRule();
                    }
                  }}
                />
              )}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setRuleOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" className="h-7 text-xs" onClick={addRule}>
                  Add rule
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Active Rules Chip Strip */}
      {activeRuleCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-muted-foreground">Active rules:</span>
          {filters.rules.map((r, idx) => {
            const dimLabel = ruleDimensions.find((d) => d.key === r.field)?.label || r.field;
            const opLabel = RULE_OPERATORS.find((o) => o.id === r.operator)?.label || r.operator;
            return (
              <Badge key={`${r.field}-${idx}`} variant="secondary" className="gap-1.5 py-0.5 pl-2 pr-1 text-[11px] font-normal">
                <span className="font-medium text-foreground">{dimLabel}</span>
                <span className="text-muted-foreground">{opLabel.toLowerCase()}</span>
                {r.value ? <span className="font-mono text-primary">&ldquo;{r.value}&rdquo;</span> : null}
                <button
                  type="button"
                  onClick={() => removeRule(idx)}
                  aria-label={`Remove ${dimLabel} rule`}
                  className="ml-0.5 rounded hover:bg-muted p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </Badge>
            );
          })}
        </div>
      )}
    </section>
  );
}
