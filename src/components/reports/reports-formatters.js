import * as XLSX from "xlsx";

export const fmtN = (n) => new Intl.NumberFormat("en-IN").format(Number(n) || 0);

export const fmtPct = (n) => `${Math.round(Number(n) || 0)}%`;

export function fmtCurrency(value, currency = "INR") {
  const num = Number(value || 0);
  if (currency === "INR") {
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
    return `₹${Math.round(num).toLocaleString("en-IN")}`;
  }
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(num);
  } catch {
    return `${currency} ${fmtN(num)}`;
  }
}

export function fmtDur(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  if (!sec) return "0s";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

// Guard CSV/Excel formulas starting with =, +, -, @, tab, or CR
export function sanitizeExportCell(val) {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const s = String(val).replace(/\r?\n/g, " ");
  if (s.length > 0 && /^[=+\-@\t]/.test(s)) return `'${s}`;
  return s;
}

function escapeCsvCell(val) {
  const safe = String(sanitizeExportCell(val));
  if (safe.includes(",") || safe.includes('"')) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function downloadRowsAsCsv(filename, headers, rows) {
  const csv = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAnalyticsWorkbook(data, filenameBase = "smoothsales-report") {
  if (!data) return;
  const wb = XLSX.utils.book_new();
  const k = data.kpis || {};
  const meta = data.meta || {};

  const summaryRows = [
    ["Workspace", meta.workspaceName || "SmoothSales CRM"],
    ["Date Range", `${meta.fromDate || ""} to ${meta.toDate || ""}`],
    ["Preset / Scope", `${meta.preset || ""} / ${meta.scope || "team"}`],
    ["Generated At", meta.generatedAt || new Date().toISOString()],
    [],
    ["Lead Metric", "Value"],
    ["Total Leads", k.totalLeads ?? 0],
    ["New Leads", k.newLeads ?? 0],
    ["Open Leads", k.openLeads ?? 0],
    ["Qualified+", k.qualifiedLeads ?? 0],
    ["Won / Booked", k.wonLeads ?? 0],
    ["Lost / Junk", k.lostLeads ?? 0],
    ["Win Rate (%)", k.winRatePct ?? 0],
    ["Pipeline Value", k.totalPipelineValue ?? 0],
    ["Won Value", k.wonDealValue ?? 0],
    [],
    ["Calling & Outreach Metric", "Value"],
    ["Total Calls", k.totalCalls ?? 0],
    ["Incoming Calls", k.incomingCalls ?? 0],
    ["Outgoing Calls", k.outgoingCalls ?? 0],
    ["Missed Calls", k.missedCalls ?? 0],
    ["Connected Calls", k.connectedCalls ?? 0],
    ["Connect Rate (%)", k.connectRatePct ?? 0],
    ["Talk Time", fmtDur(k.totalTalkSeconds)],
    ["Avg Call", fmtDur(k.avgCallSeconds)],
    ["WhatsApp Sent", k.waSent ?? 0],
    ["WhatsApp Delivered", k.waDelivered ?? 0],
    ["WhatsApp Read", k.waRead ?? 0],
    ["WhatsApp Replied", k.waReplied ?? 0],
  ].map((row) => row.map(sanitizeExportCell));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), "Summary");

  const stageRows = [
    ["Stage", "Leads", "Share %", "New", "Open", "Won", "Lost", "Deal Value"],
    ...(data.byStage || []).map((r) => [r.label, r.count, r.percentage, r.newCount, r.openCount, r.wonCount, r.lostCount, r.dealValue].map(sanitizeExportCell)),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(stageRows), "By Stage");

  const sourceRows = [
    ["Source", "Leads", "Share %", "Qualified+", "Won", "Lost", "Deal Value"],
    ...(data.bySource || []).map((r) => [r.label, r.count, r.percentage, r.qualifiedCount, r.wonCount, r.lostCount, r.dealValue].map(sanitizeExportCell)),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sourceRows), "By Source");

  const dateRows = [
    ["Period", "Total", "New", "Open", "Won", "Lost", "Win %", "Calls", "Connected", "WA Sent", "WA Read"],
    ...(data.byDate || []).map((d) => [d.label, d.total, d.newCount, d.openCount, d.wonCount, d.lostCount, d.winRatePct, d.calls, d.connectedCalls, d.waSent, d.waRead].map(sanitizeExportCell)),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dateRows), "By Date");

  const userRows = [
    ["User", "Role", "Total Leads", "New", "Open", "Qualified+", "Won", "Lost", "Win %", "Calls", "Incoming", "Outgoing", "Missed", "Connected", "Connect %", "Talk Time", "Avg Call", "Pipeline Value"],
    ...(data.byUser || []).map((u) => [
      u.name, u.role, u.totalLeads, u.newCount, u.openCount, u.qualifiedCount, u.wonCount, u.lostCount, u.winRatePct,
      u.callsHandled, u.incomingCalls, u.outgoingCalls, u.missedCalls, u.callsConnected, u.connectRatePct,
      fmtDur(u.talkTimeSeconds), fmtDur(u.avgCallSeconds), u.dealValue,
    ].map(sanitizeExportCell)),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(userRows), "By User");

  const followupRows = [
    ["Caller", "Role", "Overdue", "Due Today", "Upcoming", "Snoozed", "Total Open"],
    ...(data.liveFollowups || []).map((f) => [f.name, f.role, f.overdue, f.dueToday, f.upcoming, f.snoozed, f.totalOpen].map(sanitizeExportCell)),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(followupRows), "Live Followups");

  XLSX.writeFile(wb, `${filenameBase}_${meta.fromDate || "all"}_to_${meta.toDate || "now"}.xlsx`);
}

export const STAGE_COLORS = {
  NEW: "hsl(var(--chart-1))",
  CONTACTED: "hsl(var(--chart-2))",
  QUALIFIED: "hsl(var(--chart-3))",
  SITE_VISIT_SCHEDULED: "hsl(217 91% 56%)",
  SITE_VISIT_DONE: "hsl(190 85% 44%)",
  NEGOTIATION: "hsl(var(--chart-5))",
  BOOKED: "hsl(var(--success))",
  LOST: "hsl(var(--destructive))",
  JUNK: "hsl(var(--muted-foreground))",
};

export const CHART_PALETTE = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
  "hsl(var(--chart-2))",
  "hsl(262 83% 58%)",
  "hsl(338 78% 56%)",
  "hsl(var(--muted-foreground))",
];
