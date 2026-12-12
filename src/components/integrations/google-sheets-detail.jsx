"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Download, ExternalLink, KeyRound, Loader2, Plus, RotateCw, Send, Table2, Trash2, Unplug, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getPublicApiOrigin, rotateWebhookKey, simulateLead } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { DeliveryLog } from "./delivery-log";
import { CodeBlock, Confirm, CopyField, DetailShell, LoadError, Panel, Rows, Saving, Status, useIntegration } from "./shared";

const DEFAULT_MAPPINGS = [
  { sourceKey: "Full Name", targetField: "name", label: "Lead Name" },
  { sourceKey: "Phone", targetField: "phone", label: "Mobile / WhatsApp" },
  { sourceKey: "Email", targetField: "email", label: "Email Address" },
  { sourceKey: "City", targetField: "city", label: "City" },
  { sourceKey: "Property Interest", targetField: "propertyInterest", label: "Project / Interest" },
  { sourceKey: "Budget", targetField: "budget", label: "Budget" },
  { sourceKey: "Campaign", targetField: "campaign", label: "Campaign" },
  { sourceKey: "Notes", targetField: "notes", label: "Notes / Requirement" },
];

const CRM_TARGETS = [
  ["name", "Full Name"],
  ["firstName", "First Name"],
  ["lastName", "Last Name"],
  ["phone", "Phone / Mobile"],
  ["email", "Email"],
  ["city", "City / Location"],
  ["company", "Company"],
  ["propertyInterest", "Property / Project Interest"],
  ["budget", "Budget"],
  ["campaign", "Campaign"],
  ["notes", "Notes / Requirement"],
];

function Step({ done, n, title, hint }) {
  return (
    <li className="flex min-w-0 items-start gap-2.5">
      <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-2xs font-semibold",
        done ? "bg-success text-success-foreground" : "border border-border text-muted-foreground")} aria-hidden>
        {done ? <Check className="h-3 w-3" /> : n}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-foreground">{title}<span className="sr-only">{done ? " (done)" : " (to do)"}</span></span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </li>
  );
}

function buildAppsScript(webhookUrl) {
  const url = webhookUrl || "PASTE_YOUR_SMOOTHSALES_WEBHOOK_URL_HERE";
  return `/**
 * SmoothSales CRM — Google Sheets Lead Sync (v2)
 * Handles On Edit, On Form Submit, AND manual "Sync Pending Rows" menu clicks safely.
 */
const SMOOTHSALES_WEBHOOK = "${url}";
const STATUS_HEADER = "CRM_Sync_Status";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("SmoothSales CRM")
    .addItem("Sync Pending Rows Now", "syncPendingRows")
    .addToUi();
}

function onSheetTrigger(e) {
  if (e && e.namedValues) {
    const payload = {};
    Object.keys(e.namedValues).forEach((k) => {
      const vals = e.namedValues[k];
      if (vals && vals[0]) payload[k] = String(vals[0]).trim();
    });
    postLeadPayload(payload);
    return;
  }
  const sheet = e && e.range ? e.range.getSheet() : SpreadsheetApp.getActiveSheet();
  const rowIdx = e && e.range ? e.range.getRow() : sheet.getLastRow();
  if (rowIdx <= 1) return;
  syncSingleRow(sheet, rowIdx);
}

function syncPendingRows() {
  const sheet = SpreadsheetApp.getActiveSheet();
  const lastRow = sheet.getLastRow();
  for (let r = 2; r <= lastRow; r++) {
    syncSingleRow(sheet, r);
  }
}

function syncSingleRow(sheet, rowIdx) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h || "").trim());
  let statusCol = headers.indexOf(STATUS_HEADER) + 1;
  if (statusCol === 0) {
    statusCol = headers.length + 1;
    sheet.getRange(1, statusCol).setValue(STATUS_HEADER);
  }
  const currentStatus = String(sheet.getRange(rowIdx, statusCol).getValue() || "").trim();
  if (currentStatus.startsWith("Synced")) return;

  const rowValues = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
  const payload = {};
  headers.forEach((h, i) => {
    if (h && h !== STATUS_HEADER && rowValues[i] !== "" && rowValues[i] !== null) {
      payload[h] = String(rowValues[i]).trim();
    }
  });
  if (!payload.Phone && !payload.Mobile && !payload.phone && !payload.Email && !payload.email && !payload["Phone Number"]) {
    return;
  }

  const res = postLeadPayload(payload);
  sheet.getRange(rowIdx, statusCol).setValue(res);
}

function postLeadPayload(payload) {
  const resp = UrlFetchApp.fetch(SMOOTHSALES_WEBHOOK, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  const code = resp.getResponseCode();
  return code >= 200 && code < 300 ? "Synced " + new Date().toLocaleDateString() : "Error HTTP " + code;
}`;
}

export function GoogleSheetsDetail() {
  const { state, data, busy, load, save, test, remove } = useIntegration("google_sheets");

  const [freshUrl, setFreshUrl] = useState("");
  const [rotating, setRotating] = useState(false);
  const [mappings, setMappings] = useState(DEFAULT_MAPPINGS);

  const [simForm, setSimForm] = useState({
    "Full Name": "Neha Joshi",
    "Phone": "+919822334455",
    "Email": "neha@corp.in",
    "City": "Bengaluru",
    "Property Interest": "Oakwood Villas",
    "Budget": "18500000",
    "Notes": "Looking for 4 BHK corner unit",
  });
  const [simBusy, setSimBusy] = useState(false);
  const [simResult, setSimResult] = useState(null);

  useEffect(() => {
    if (!data) return;
    const saved = data.config?.fieldMappings;
    setMappings(Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_MAPPINGS);
  }, [data]);

  const hasWebhook = !!data?.webhookKeyHint || !!freshUrl;
  const fullMaskedUrl = useMemo(() => {
    if (!data?.webhookUrlMasked) return "";
    return data.webhookUrlMasked.startsWith("http")
      ? data.webhookUrlMasked
      : `${getPublicApiOrigin()}${data.webhookUrlMasked}`;
  }, [data?.webhookUrlMasked]);

  const scriptCode = useMemo(() => buildAppsScript(freshUrl), [freshUrl]);

  const handleRotate = async () => {
    setRotating(true);
    try {
      const r = await rotateWebhookKey("google_sheets");
      const rawUrl = r?.webhookUrl || r?.url || "";
      setFreshUrl(rawUrl.startsWith("http") ? rawUrl : `${getPublicApiOrigin()}${rawUrl}`);
      toast.success("Google Sheets webhook URL generated!", {
        description: "The Apps Script snippet below is now pre-filled with your live URL.",
      });
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not issue webhook URL");
    } finally {
      setRotating(false);
    }
  };

  const handleDownloadCsv = () => {
    const headers = mappings.map((m) => m.sourceKey).filter(Boolean);
    const sample = headers.map((h) => {
      if (/name/i.test(h)) return "Aakash Mehta";
      if (/phone|mobile|whatsapp/i.test(h)) return "+919876543210";
      if (/email/i.test(h)) return "aakash@example.com";
      if (/city|location/i.test(h)) return "Mumbai";
      if (/property|project/i.test(h)) return "Skyline Residences";
      if (/budget/i.test(h)) return "15000000";
      if (/campaign/i.test(h)) return "sheets_launch";
      return "Interested in brochure";
    });
    const csv = `${headers.join(",")}\n${sample.join(",")}\n`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smoothsales-google-sheets-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveMappings = async () => {
    const clean = mappings.filter((m) => m.sourceKey?.trim() && m.targetField?.trim());
    await save({ config: { fieldMappings: clean } }, "Column mappings saved");
  };

  const handleSimulate = async (e) => {
    e.preventDefault();
    setSimBusy(true);
    setSimResult(null);
    try {
      const res = await simulateLead("google_sheets", simForm);
      setSimResult(res);
      toast.success("Sample sheet row imported as lead!");
      await load();
    } catch (err) {
      toast.error(err?.message || "Could not simulate row sync");
    } finally {
      setSimBusy(false);
    }
  };

  const toggleEnabled = (on) => save({ enabled: on, config: {} }, on ? "Google Sheets sync turned on" : "Google Sheets sync paused");

  return (
    <DetailShell
      integrationKey="google_sheets"
      title="Google Sheets"
      status={data?.status}
      description="Push new and edited rows from any Google Sheet straight into SmoothSales CRM using a crash-safe Apps Script with row sync tracking."
      testMessage={data?.lastTestMessage}
      testedAt={data?.lastTestedAt}
      testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggleEnabled} disabled={!!busy || !hasWebhook} />
            Sync rows
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || !hasWebhook}>
            <Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection
          </Button>
          {data.configured && (
            <Confirm
              trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Google Sheets?"
              action="Disconnect"
              onConfirm={async () => { await remove(); setFreshUrl(""); }}
              description="Revokes your sheet webhook URL and clears column mappings. Synced leads remain in the CRM."
            />
          )}
        </>
      )}
    >
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load Google Sheets settings." onRetry={load} />}
      {state === "ready" && (
        <>
          <section aria-labelledby="gs-steps-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="gs-steps-h" className="sr-only">Setup progress</h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Step n={1} done={hasWebhook} title="Generate webhook URL" hint="Creates a private URL for your spreadsheet." />
              <Step n={2} done={hasWebhook} title="Paste Apps Script" hint="Extensions -> Apps Script inside your Google Sheet." />
              <Step n={3} done={hasWebhook} title="Add trigger" hint="Trigger onSheetTrigger on Edit or Form Submit." />
              <Step n={4} done={!!data.lastEventAt} title="Rows syncing live" hint="CRM_Sync_Status tracks each synced row." />
            </ol>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {/* Left: Webhook + Apps Script + Column Mapping */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="gs-hook"
                title="Sheet webhook endpoint"
                description="Generate or rotate your workspace endpoint, then copy the pre-filled Apps Script into your sheet."
                action={
                  <Button type="button" variant="outline" size="sm" onClick={handleDownloadCsv} className="h-8 text-xs">
                    <Download className="h-3.5 w-3.5 mr-1" /> CSV Template
                  </Button>
                }
              >
                {freshUrl ? (
                  <CopyField label="Live Webhook URL (embedded below)" value={freshUrl} />
                ) : fullMaskedUrl ? (
                  <div className="space-y-1.5">
                    <CopyField label="Webhook URL (masked for security)" value={fullMaskedUrl} canCopy={false} />
                    <p className="text-xs text-muted-foreground">
                      Rotate the key below to reveal a fresh copyable URL automatically embedded in the script.
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Generate a webhook URL first before copying the Apps Script.</p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {hasWebhook ? (
                    <Confirm
                      trigger={
                        <Button type="button" variant="outline" size="sm" disabled={rotating}>
                          <RotateCw className={cn("h-3.5 w-3.5", rotating && "animate-spin")} />
                          Rotate webhook URL
                        </Button>
                      }
                      title="Rotate Google Sheets webhook URL?"
                      action="Generate new URL"
                      destructive={false}
                      onConfirm={handleRotate}
                      description="Updates the secret path. You will need to update SMOOTHSALES_WEBHOOK inside Apps Script."
                    />
                  ) : (
                    <Button type="button" size="sm" onClick={handleRotate} disabled={rotating}>
                      {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <KeyRound className="h-3.5 w-3.5 mr-1" />}
                      Generate webhook URL
                    </Button>
                  )}
                  <a href="https://sheets.new" target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Create new Google Sheet <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                  </a>
                </div>
              </Panel>

              <Panel
                id="gs-script"
                title="Google Apps Script"
                description="In your Google Sheet open Extensions -> Apps Script, paste this code, save, and add an installable trigger pointing to onSheetTrigger."
                action={<Status tone={freshUrl ? "success" : "warning"}>{freshUrl ? "Live URL ready" : "Rotate URL to pre-fill"}</Status>}
              >
                <CodeBlock code={scriptCode} label="Google Apps Script" />
              </Panel>

              <Panel
                id="gs-map"
                title="Sheet column mappings"
                description="Exact header names from Row 1 of your spreadsheet mapped to SmoothSales CRM lead fields."
                action={
                  <Button type="button" size="sm" variant="outline" onClick={() => setMappings((m) => [...m, { sourceKey: "", targetField: "notes" }])} className="h-8 text-xs">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add column
                  </Button>
                }
              >
                <div className="space-y-2">
                  {mappings.map((m, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                      <Input
                        value={m.sourceKey}
                        onChange={(e) => setMappings((list) => list.map((it, i) => (i === idx ? { ...it, sourceKey: e.target.value } : it)))}
                        placeholder="Sheet column header"
                        aria-label={`Column header ${idx + 1}`}
                        className="h-8 text-xs"
                      />
                      <Select
                        value={m.targetField}
                        onValueChange={(v) => setMappings((list) => list.map((it, i) => (i === idx ? { ...it, targetField: v } : it)))}
                      >
                        <SelectTrigger className="h-8 text-xs" aria-label={`CRM field ${idx + 1}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CRM_TARGETS.map(([val, lbl]) => <SelectItem key={val} value={val}>{lbl}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        aria-label={`Remove mapping ${idx + 1}`}
                        onClick={() => setMappings((list) => list.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
                <Button type="button" size="sm" onClick={handleSaveMappings} disabled={!!busy}>
                  <Saving on={busy === "save"} /> Save column mapping
                </Button>
              </Panel>
            </div>

            {/* Right: Row Simulator + Delivery Log */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="gs-sim"
                title="Test sheet row sync"
                description="Sends a sample row payload through your column mappings to verify phone normalization and lead creation."
              >
                <form onSubmit={handleSimulate} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {Object.entries(simForm).map(([k, v]) => (
                      <div key={k} className="space-y-1">
                        <Label htmlFor={`gs-sim-${k}`} className="text-xs">{k}</Label>
                        <Input
                          id={`gs-sim-${k}`}
                          value={v}
                          onChange={(e) => setSimForm((s) => ({ ...s, [k]: e.target.value }))}
                          className="h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <Button type="submit" size="sm" disabled={simBusy}>
                    {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Send className="h-3.5 w-3.5 mr-1" />}
                    Test Sync Row
                  </Button>
                </form>

                {simResult && (
                  <div className="rounded-md border border-success/40 bg-success/5 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <Table2 className="h-4 w-4 text-success" />
                      Row created lead cleanly
                    </span>
                    {simResult.leadId && (
                      <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                        <Link href={`/leads/active/${simResult.leadId}`}>Open Lead</Link>
                      </Button>
                    )}
                  </div>
                )}
              </Panel>

              <DeliveryLog
                source="google_sheets"
                title="Synced rows log"
                description="Every webhook delivery posted by your Google Sheets Apps Script."
                emptyText="No Google Sheet rows synced yet."
              />
            </div>
          </div>
        </>
      )}
    </DetailShell>
  );
}
