"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileJson, Megaphone, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { conversionsApi } from "@/lib/api/integrations";
import { CONVERSION_STATUS, ConversionDetailDialog, MatchKeys } from "@/components/integrations/conversion-log";
import { CodeBlock, Status, ago, stageLabel, when } from "@/components/integrations/shared";

const PLATFORM = { META: "Meta", GOOGLE: "Google" };
const SETTINGS = { META: "/integrations/meta_capi", GOOGLE: "/integrations/google_oci" };

/**
 * What this lead reported to Meta (and Google), what came back, and what its current stage
 * would send. Lets a manager send the current stage by hand.
 */
export function LeadConversionsCard({ customerId }) {
  const [state, setState] = useState("loading"); // loading | ready | error | denied
  const [data, setData] = useState(null);
  const [sending, setSending] = useState(null);
  const [open, setOpen] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await conversionsApi.forLead(customerId));
      setState("ready");
    } catch (e) {
      setState(e?.status === 403 ? "denied" : "error");
    }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  // Refresh after a stage change on this page; the outbox is written right after the save commits.
  useEffect(() => {
    const onUpdated = (e) => {
      if (!e?.detail?.lead?.id || String(e.detail.lead.id) === String(customerId)) setTimeout(load, 1500);
    };
    window.addEventListener("smoothsales:lead-updated", onUpdated);
    return () => window.removeEventListener("smoothsales:lead-updated", onUpdated);
  }, [load, customerId]);

  const sendNow = async (destination) => {
    setSending(destination);
    try {
      const e = await conversionsApi.sendNow(customerId, destination);
      if (e?.status === "SENT") toast.success(`Sent to ${PLATFORM[destination]}`, { description: `${e.eventName}${e.providerRef ? ` · trace ${e.providerRef}` : ""}` });
      else toast.error(`${PLATFORM[destination]} did not accept it`, { description: e?.error || e?.status });
      await load();
      if (e && e.status !== "SENT") setOpen(e);
    } catch (err) {
      toast.error(err?.status === 403 ? "Only managers and admins can send conversions by hand" : err?.message || "Could not send");
    } finally {
      setSending(null);
    }
  };

  if (state === "denied") return null; // same rule as the lead itself; nothing to show

  const items = data?.items || [];
  const sections = ["META", "GOOGLE"]
    .map((d) => [d, data?.[d.toLowerCase()]])
    .filter(([d, p]) => p && (p.enabled || items.some((e) => e.destination === d) || d === "META"));

  return (
    <Card className="border-border shadow-sm">
      <CardHeader className="px-4 py-3 pb-2 flex flex-row items-center justify-between space-y-0">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Megaphone className="h-3.5 w-3.5 text-primary" aria-hidden />Ad conversions
        </h3>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setState("loading"); load(); }}
          aria-label="Refresh ad conversions" disabled={state === "loading"}>
          <RefreshCw className={state === "loading" ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
        </Button>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        {state === "loading" && (
          <div className="space-y-2" aria-busy="true" aria-label="Loading ad conversions">
            {[0, 1, 2].map((i) => <div key={i} className="h-9 rounded-md bg-muted animate-pulse" />)}
          </div>
        )}
        {state === "error" && (
          <div role="alert" className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 p-2.5">
            <p className="text-xs text-foreground">Could not load what was sent to Meta.</p>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => { setState("loading"); load(); }}>Retry</Button>
          </div>
        )}
        {state === "ready" && (
          <>
            {sections.map(([d, p]) => {
              const existing = p.existing;
              const done = existing && (existing.status === "SENT" || existing.status === "SENDING");
              return (
                <section key={d} className="rounded-md border border-border p-2.5 space-y-2" aria-label={`${PLATFORM[d]} conversions`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">{PLATFORM[d]}</p>
                    {p.enabled ? <Status tone="success">On</Status> : (
                      <Link href={SETTINGS[d]} className="text-2xs font-medium text-primary underline underline-offset-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        Set up
                      </Link>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Current stage <span className="font-medium text-foreground">{stageLabel(p.stage)}</span>
                    {p.eventName ? <> → <span className="font-mono text-foreground">{p.eventName}</span></> : " is not reported"}
                  </p>
                  {existing ? (
                    <p className="text-xs flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Status tone={(CONVERSION_STATUS[existing.status] || ["muted"])[0]}>{(CONVERSION_STATUS[existing.status] || [, existing.status])[1]}</Status>
                      <span className="text-muted-foreground">{ago(existing.sentAt || existing.lastAttemptAt || existing.createdAt)}</span>
                    </p>
                  ) : p.blockers?.length ? (
                    <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-0.5">
                      {p.blockers.map((b) => <li key={b}>{b}</li>)}
                    </ul>
                  ) : p.automatic ? (
                    <p className="text-xs text-muted-foreground">Will be sent automatically within a minute.</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Not sent automatically: {p.outOfScope}. You can send it by hand.</p>
                  )}
                  {p.enabled && p.eventName && (
                    <div className="flex flex-wrap gap-1.5">
                      {!done && p.canSend && (
                        <Button size="sm" className="h-7 text-xs gap-1" onClick={() => sendNow(d)} disabled={!!sending}>
                          {sending === d ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          {existing ? "Send again" : `Send to ${PLATFORM[d]}`}
                        </Button>
                      )}
                      {p.payload && (
                        <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setPreview(p)}>
                          <FileJson className="h-3 w-3" />Preview
                        </Button>
                      )}
                      {existing && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setOpen(existing)}>Details</Button>
                      )}
                    </div>
                  )}
                </section>
              );
            })}

            <div className="space-y-1.5">
              <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">History</p>
              {items.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nothing reported for this lead yet.</p>
              ) : (
                <ul className="divide-y divide-border border-y border-border">
                  {items.map((e) => {
                    const [tone, label] = CONVERSION_STATUS[e.status] || ["muted", e.status];
                    return (
                      <li key={e.id}>
                        <button type="button" onClick={() => setOpen(e)}
                          className="w-full text-left py-2 space-y-1 rounded-sm hover:bg-muted/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                          <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                            <Status tone={tone}>{label}</Status>
                            <span className="text-2xs text-muted-foreground" title={when(e.lastAttemptAt || e.createdAt)}>
                              {PLATFORM[e.destination]} · {ago(e.lastAttemptAt || e.createdAt)}
                            </span>
                          </span>
                          <span className="block text-xs text-foreground">
                            {stageLabel(e.stage)} → <span className="font-mono">{e.eventName}</span>
                            {e.trigger === "MANUAL" && <span className="text-muted-foreground"> · by hand</span>}
                            {e.responseCode && <span className="text-muted-foreground"> · HTTP {e.responseCode}</span>}
                          </span>
                          {e.error && <span className="block text-xs text-destructive break-words">{e.error}</span>}
                          <MatchKeys keys={e.matchKeys} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </CardContent>
      <ConversionDetailDialog event={open} platform={PLATFORM[open?.destination] || "Meta"} onClose={() => setOpen(null)} />
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>What would be sent to Meta</DialogTitle>
            <DialogDescription>
              The event for the current stage, built from this lead now. Nothing is sent from this preview. Hashed values are shortened.
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              <MatchKeys keys={Object.keys(preview.payload?.user_data || {})} />
              <CodeBlock code={JSON.stringify(preview.payload, null, 2)} label="preview" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
