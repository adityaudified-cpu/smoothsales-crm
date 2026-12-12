"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileJson, RefreshCw, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { conversionsApi } from "@/lib/api/integrations";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { CodeBlock, Empty, LoadError, Panel, Rows, STAGES, Saving, Status, ago, stageLabel, when } from "./shared";

export const CONVERSION_STATUS = {
  PENDING: ["info", "Waiting"],
  SENDING: ["info", "Sending"],
  SENT: ["success", "Sent"],
  FAILED: ["warning", "Retrying"],
  REJECTED: ["destructive", "Rejected"],
  SKIPPED: ["muted", "Skipped"],
};
const STATUS = CONVERSION_STATUS;

/** Google processes an accepted upload later; this is how it went. */
export const PROVIDER_STATUS = {
  PROCESSING: ["info", "Google is processing"],
  SUCCESS: ["success", "Google matched it"],
  PARTIAL_SUCCESS: ["warning", "Partly matched"],
  FAILED: ["destructive", "Google could not use it"],
};

export function ProviderStatus({ event }) {
  if (event?.destination !== "GOOGLE" || event?.status !== "SENT") return null;
  const [tone, label] = PROVIDER_STATUS[event.providerStatus] || ["muted", "Result due ~30 min after upload"];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 text-xs">
      <Status tone={tone}>{label}</Status>
      {event.providerDetail && <span className="text-muted-foreground break-words">{event.providerDetail}</span>}
    </span>
  );
}

/** Plain-language names for the identifiers Meta / Google match a lead on. */
export const MATCH_KEY_LABELS = {
  lead_id: "Meta lead ID",
  em: "Email",
  ph: "Phone",
  fn: "First name",
  ln: "Last name",
  ct: "City",
  country: "Country",
  external_id: "CRM lead ID",
  fbc: "Click ID (fbc)",
  fbp: "Browser ID (fbp)",
  gclid: "GCLID",
  gbraid: "GBRAID",
  wbraid: "WBRAID",
  emailAddress: "Email",
  phoneNumber: "Phone",
};

export function MatchKeys({ keys }) {
  if (!keys?.length) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Matched by">
      {keys.map((k) => (
        <li key={k} className="rounded-sm border border-border bg-muted/40 px-1.5 py-0.5 text-2xs font-medium text-foreground">
          {MATCH_KEY_LABELS[k] || k}
        </li>
      ))}
    </ul>
  );
}

const pretty = (raw) => {
  if (!raw) return "";
  try { return JSON.stringify(typeof raw === "string" ? JSON.parse(raw) : raw, null, 2); } catch { return String(raw); }
};

/** The exact exchange with the platform for one conversion: what was sent and what came back. */
export function ConversionDetailDialog({ event, platform, onClose }) {
  const [tone, label] = STATUS[event?.status] || ["muted", event?.status];
  return (
    <Dialog open={!!event} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{event ? `${stageLabel(event.stage)} → ${event.eventName}` : "Conversion"}</DialogTitle>
          <DialogDescription>What the CRM sent to {platform} for this lead, and {platform}&apos;s answer.</DialogDescription>
        </DialogHeader>
        {event && (
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
              {[
                ["Status", <Status key="s" tone={tone}>{label}</Status>],
                ["Triggered", event.trigger === "MANUAL" ? "By hand" : "Stage change"],
                ["Attempts", event.attempts],
                ["Stage reached", when(event.eventTime)],
                ["Last attempt", event.lastAttemptAt ? when(event.lastAttemptAt) : "Not yet"],
                ["Sent", event.sentAt ? when(event.sentAt) : "—"],
                ["HTTP status", event.responseCode ?? "—"],
                [platform === "Meta" ? "fbtrace_id" : "Request ID", event.providerRef || "—"],
                ...(event.status === "FAILED" && event.nextAttemptAt ? [["Next try", when(event.nextAttemptAt)]] : []),
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 text-foreground font-mono break-all">{v}</dd>
                </div>
              ))}
            </dl>
            {event.destination === "GOOGLE" && event.status === "SENT" && (
              <div className="space-y-1">
                <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Google processing</p>
                <ProviderStatus event={event} />
                {event.providerCheckedAt && <p className="text-2xs text-muted-foreground">Checked {when(event.providerCheckedAt)}</p>}
              </div>
            )}
            {event.error && (
              <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-foreground break-words">
                {event.error}
              </div>
            )}
            {event.matchKeys?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Matched by</p>
                <MatchKeys keys={event.matchKeys} />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Sent to {platform}</p>
              {event.request ? <CodeBlock code={pretty(event.request)} label="request" />
                : <p className="text-xs text-muted-foreground">Nothing was sent yet{event.status === "SKIPPED" ? " — the lead was skipped before sending." : "."}</p>}
              {event.request && <p className="text-2xs text-muted-foreground">Hashed values are shortened here. The access token is never stored.</p>}
            </div>
            <div className="space-y-1.5">
              <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{platform}&apos;s answer</p>
              {event.response ? <CodeBlock code={pretty(event.response)} label="response" />
                : <p className="text-xs text-muted-foreground">{event.responseCode ? `${platform} answered HTTP ${event.responseCode} with an empty body.`
                  : event.request ? `No answer received (${platform} could not be reached).` : "No answer yet."}</p>}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Stage → event/action editor shared by Meta and Google. */
export function StageMap({ value, onChange, columnLabel, placeholder, inputMode, hint }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[8rem_1fr] sm:grid-cols-[12rem_1fr] gap-x-3 text-2xs font-medium uppercase tracking-wider text-muted-foreground">
        <span>When a lead becomes</span><span>{columnLabel}</span>
      </div>
      {STAGES.map(([key, label]) => (
        <div key={key} className="grid grid-cols-[8rem_1fr] sm:grid-cols-[12rem_1fr] items-center gap-x-3">
          <label htmlFor={`sm-${key}`} className="text-sm text-foreground">{label}</label>
          <Input id={`sm-${key}`} inputMode={inputMode} value={value[key] || ""} placeholder={placeholder}
            onChange={(e) => onChange({ ...value, [key]: e.target.value })} className="h-8 text-xs" />
        </div>
      ))}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ConversionLog({ destination, platform }) {
  const [state, setState] = useState("loading");
  const [data, setData] = useState({ items: [], total: 0, stats: {} });
  const [filter, setFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(null);
  const [open, setOpen] = useState(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await conversionsApi.list(destination, { status: filter === "ALL" ? undefined : filter, page }));
      setState("ready");
    } catch {
      setState("error");
    } finally {
      setRefreshing(false);
    }
  }, [destination, filter, page]);
  useEffect(() => { load(); }, [load]);

  const retry = async (id) => {
    setRetrying(id);
    try {
      await conversionsApi.retry(id);
      toast.success("Queued again");
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not retry");
    } finally {
      setRetrying(null);
    }
  };

  const s = data.stats || {};
  const pages = Math.ceil((data.total || 0) / 25);
  return (
    <Panel id="clog" title="Conversions" description={`Everything reported to ${platform}. A lead reports each event once.`}
      action={
        <div className="flex items-center gap-2">
          <Select value={filter} onValueChange={(v) => { setFilter(v); setPage(0); }}>
            <SelectTrigger className="h-8 w-32 text-xs" aria-label="Filter by status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              {Object.entries(STATUS).filter(([k]) => k !== "SENDING").map(([k, [, label]]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" className="h-8 w-8" aria-label="Refresh" onClick={load} disabled={refreshing}>
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          </Button>
        </div>
      }>
      {state === "loading" && <Rows />}
      {state === "error" && <LoadError message="Could not load conversions." onRetry={load} />}
      {state === "ready" && (
        <>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
            {[["Sent", s.SENT], ["Waiting", (s.PENDING || 0) + (s.SENDING || 0) + (s.FAILED || 0)], ["Rejected", s.REJECTED], ["Skipped", s.SKIPPED]].map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-1.5">
                <dt className="text-muted-foreground">{k}</dt><dd className="font-semibold tabular text-foreground">{v || 0}</dd>
              </div>
            ))}
            <div className="text-muted-foreground">last 30 days</div>
          </dl>
          {data.items.length === 0 ? (
            <Empty>{filter === "ALL" ? "Nothing yet. Move a lead from this platform to a mapped stage to report the first one." : "No conversions with this status."}</Empty>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {data.items.map((e) => {
                const [tone, label] = STATUS[e.status] || ["muted", e.status];
                return (
                  <li key={e.id} className="py-2.5 grid gap-x-4 gap-y-1 sm:grid-cols-[7rem_1fr_auto] items-start">
                    <Status tone={tone}>{label}</Status>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm text-foreground">
                        {stageLabel(e.stage)} <span className="text-muted-foreground">→</span> <span className="font-mono text-xs">{e.eventName}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        <Link className="font-medium text-foreground underline underline-offset-2 hover:text-primary rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          href={`/leads/active/${encodeLeadId(e.customerId)}`}>{e.leadName || "Open lead"}</Link>
                        {" · "}<span title={when(e.eventTime)}>{ago(e.eventTime)}</span>
                        {e.trigger === "MANUAL" && " · sent by hand"}
                        {e.attempts > 1 && ` · ${e.attempts} tries`}
                        {e.responseCode && ` · HTTP ${e.responseCode}`}
                        {e.status === "FAILED" && e.nextAttemptAt && ` · next try ${new Date(e.nextAttemptAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                      </p>
                      {e.error && <p className="text-xs text-foreground break-words">{e.error}</p>}
                      <ProviderStatus event={e} />
                      <MatchKeys keys={e.matchKeys} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => setOpen(e)} aria-label={`Show what was sent for ${e.leadName || "this lead"}`}>
                        <FileJson /> Details
                      </Button>
                      {["REJECTED", "SKIPPED", "FAILED"].includes(e.status) && (
                        <Button variant="outline" size="sm" onClick={() => retry(e.id)} disabled={retrying === e.id}>
                          {retrying === e.id ? <Saving on /> : <RotateCw />} Retry
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="tabular">{page + 1} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
      <ConversionDetailDialog event={open} platform={platform} onClose={() => setOpen(null)} />
    </Panel>
  );
}
