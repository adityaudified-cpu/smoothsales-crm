"use client";

import React, { useMemo } from "react";
import { BookmarkPlus, ClipboardList, Download, Grid3X3, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ReportPanel } from "./reports-breakdown-charts";
import { CHART_PALETTE, downloadRowsAsCsv, fmtCurrency, fmtN } from "./reports-formatters";

const MEASURES = [
  { id: "lead_count", label: "Lead count" },
  { id: "won_count", label: "Won count" },
  { id: "win_rate", label: "Win rate (%)" },
  { id: "deal_value", label: "Deal value" },
  { id: "call_count", label: "Total calls" },
];

export function ReportsCustomMatrixPanel({
  customFieldBreakdown,
  customFieldMatrix,
  dimensions = [],
  customFieldKey,
  matrixRowField,
  matrixColField,
  matrixMeasure,
  pinnedViews = [],
  onChangeCustomField,
  onChangeMatrix,
  onPinView,
  onRemovePinnedView,
  onApplyPinnedView,
  currency = "INR",
}) {
  const breakdownRows = customFieldBreakdown?.rows || [];
  const maxBreakdown = Math.max(1, ...breakdownRows.map((r) => Number(r.count || 0)));

  const matrixCols = customFieldMatrix?.columns || [];
  const matrixRows = customFieldMatrix?.rows || [];
  const colTotals = customFieldMatrix?.colTotals || [];
  const grandTotal = customFieldMatrix?.grandTotal || 0;

  const maxCellVal = useMemo(() => {
    let max = 0;
    matrixRows.forEach((r) =>
      (r.cells || []).forEach((c) => {
        if (Number(c.value) > max) max = Number(c.value);
      })
    );
    return Math.max(1, max);
  }, [matrixRows]);

  const formatCellVal = (val) => {
    if (matrixMeasure === "win_rate") return `${Math.round(Number(val) || 0)}%`;
    if (matrixMeasure === "deal_value") return fmtCurrency(val, currency);
    return fmtN(val);
  };

  const exportBreakdownCsv = () => {
    downloadRowsAsCsv(
      `custom_field_${customFieldBreakdown?.fieldKey || "breakdown"}`,
      [customFieldBreakdown?.fieldLabel || "Value", "Leads", "Share %", "Won", "Lost", "Deal Value"],
      breakdownRows.map((r) => [r.label, r.count, `${r.percentage}%`, r.wonCount, r.lostCount, r.dealValue])
    );
  };

  const exportMatrixCsv = () => {
    downloadRowsAsCsv(
      `matrix_${matrixRowField}_by_${matrixColField}`,
      [
        `${customFieldMatrix?.rowLabel || "Row"} \\ ${customFieldMatrix?.colLabel || "Col"}`,
        ...matrixCols.map((c) => c.label),
        "Total",
      ],
      [
        ...matrixRows.map((r) => [
          r.rowLabel,
          ...(r.cells || []).map((c) => c.value),
          r.rowTotal,
        ]),
        ["Total", ...colTotals, grandTotal],
      ]
    );
  };

  return (
    <div className="space-y-4">
      {/* Peer Card 1: Leads by Custom Field / Attribute */}
      <ReportPanel
        icon={ClipboardList}
        title="Leads by Custom Field"
        subtitle={
          customFieldBreakdown
            ? `${fmtN(customFieldBreakdown.totalMatched)} leads have a value for ${customFieldBreakdown.fieldLabel}`
            : "Inspect distribution across any custom or CRM attribute"
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={customFieldKey || "city"} onValueChange={onChangeCustomField}>
              <SelectTrigger className="h-8 w-52 text-xs bg-background">
                <SelectValue placeholder="Pick a field..." />
              </SelectTrigger>
              <SelectContent>
                {dimensions.map((d) => (
                  <SelectItem key={d.key} value={d.key}>
                    {d.label}
                    {d.custom ? " (Custom)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportBreakdownCsv}
              disabled={breakdownRows.length === 0}
              className="h-8 px-2.5 text-xs gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </div>
        }
      >
        {breakdownRows.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            No matching values found for this field.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 space-y-2.5">
              {breakdownRows.slice(0, 10).map((row, idx) => {
                const widthPct = Math.max(4, Math.round((Number(row.count || 0) * 100) / maxBreakdown));
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground truncate">{row.label}</span>
                      <span className="font-mono tabular-nums shrink-0 text-foreground">
                        <strong>{fmtN(row.count)}</strong>
                        <span className="text-muted-foreground text-[11px] ml-1.5">({row.percentage}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-6 rounded-lg border border-border overflow-hidden">
              <div className="max-h-[280px] overflow-auto">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 bg-muted/95 border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-left font-semibold">Value</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Leads</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Won</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Lost</th>
                      <th scope="col" className="px-3 py-2 text-right font-semibold">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {breakdownRows.map((row) => (
                      <tr key={row.key} className="hover:bg-muted/35">
                        <td className="px-3 py-2 font-medium text-foreground max-w-[180px] truncate">{row.label}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">{fmtN(row.count)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-success">{fmtN(row.wonCount)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-destructive">{fmtN(row.lostCount)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-muted-foreground">
                          {fmtCurrency(row.dealValue, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </ReportPanel>

      {/* Peer Card 2: Custom-Field Cross-Tab Matrix (Clean 3-col inline controls!) */}
      <ReportPanel
        icon={Grid3X3}
        title="Custom-Field Matrix"
        subtitle="Two-dimensional pivot cross-tabulation with cell intensity shading"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportMatrixCsv}
              disabled={matrixRows.length === 0}
              className="h-8 px-2.5 text-xs gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onPinView}
              className="h-8 px-3 text-xs gap-1.5"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Pin view
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Compact 3-Column Selector Bar (replaces tall vertically stacked selects) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">Rows</label>
              <Select
                value={matrixRowField || "source"}
                onValueChange={(v) => onChangeMatrix({ matrixRowField: v })}
              >
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Row dimension" />
                </SelectTrigger>
                <SelectContent>
                  {dimensions.map((d) => (
                    <SelectItem key={d.key} value={d.key}>
                      {d.label}
                      {d.custom ? " (Custom)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">Columns</label>
              <Select
                value={matrixColField || "stage"}
                onValueChange={(v) => onChangeMatrix({ matrixColField: v })}
              >
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Column dimension" />
                </SelectTrigger>
                <SelectContent>
                  {dimensions.map((d) => (
                    <SelectItem key={d.key} value={d.key}>
                      {d.label}
                      {d.custom ? " (Custom)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground">Measure</label>
              <Select
                value={matrixMeasure || "lead_count"}
                onValueChange={(v) => onChangeMatrix({ matrixMeasure: v })}
              >
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue placeholder="Measure" />
                </SelectTrigger>
                <SelectContent>
                  {MEASURES.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Pinned Matrix Views */}
          {pinnedViews.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Pinned matrix views:</span>
              {pinnedViews.map((pv) => (
                <Badge
                  key={pv.id}
                  variant="secondary"
                  className="gap-1.5 py-0.5 pl-2.5 pr-1 text-[11px] font-normal cursor-pointer hover:bg-accent"
                  onClick={() => onApplyPinnedView?.(pv)}
                >
                  <span className="font-medium text-foreground">{pv.label}</span>
                  <button
                    type="button"
                    aria-label={`Unpin ${pv.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemovePinnedView?.(pv.id);
                    }}
                    className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          {/* Cross-tab Pivot Table */}
          {matrixRows.length === 0 || matrixCols.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No cross-tab data available for the selected dimensions and filters.
            </p>
          ) : (
            <div className="rounded-lg border border-border overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-xs">
                <thead className="border-b border-border bg-muted/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2.5 text-left font-semibold sticky left-0 bg-muted/95 z-10">
                      {customFieldMatrix?.rowLabel} \ {customFieldMatrix?.colLabel}
                    </th>
                    {matrixCols.map((col) => (
                      <th key={col.key} scope="col" className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                        {col.label}
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-2.5 text-right font-semibold bg-secondary/60 whitespace-nowrap">
                      {matrixMeasure === "win_rate" ? "Avg Win %" : "Total"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {matrixRows.map((row) => (
                    <tr key={row.rowKey} className="hover:bg-muted/20">
                      <td className="px-3 py-2 font-medium text-foreground sticky left-0 bg-card z-10 whitespace-nowrap max-w-[200px] truncate border-r border-border/60">
                        {row.rowLabel}
                      </td>
                      {(row.cells || []).map((cell) => {
                        const num = Number(cell.value || 0);
                        const alpha = num > 0 ? Math.min(0.24, 0.04 + (num / maxCellVal) * 0.2) : 0;
                        return (
                          <td
                            key={cell.colKey}
                            className={cn(
                              "px-3 py-2 text-right font-mono tabular-nums transition-colors",
                              num === 0 ? "text-muted-foreground/50" : "text-foreground font-medium"
                            )}
                            style={alpha > 0 ? { backgroundColor: `hsl(var(--primary) / ${alpha.toFixed(2)})` } : undefined}
                            title={`${row.rowLabel} × ${cell.colKey}: ${fmtN(cell.leadCount)} leads · ${fmtN(cell.wonCount)} won`}
                          >
                            {num === 0 && matrixMeasure !== "win_rate" ? "—" : formatCellVal(num)}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-mono font-bold tabular-nums bg-secondary/40 text-foreground border-l border-border/60">
                        {formatCellVal(row.rowTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-border bg-secondary/70 font-semibold text-foreground">
                  <tr>
                    <td className="px-3 py-2.5 text-left sticky left-0 bg-secondary z-10 border-r border-border/60">
                      {matrixMeasure === "win_rate" ? "Overall Win %" : "Column Total"}
                    </td>
                    {colTotals.map((val, idx) => (
                      <td key={matrixCols[idx]?.key || idx} className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatCellVal(val)}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums border-l border-border/60">
                      {formatCellVal(grandTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      </ReportPanel>
    </div>
  );
}
