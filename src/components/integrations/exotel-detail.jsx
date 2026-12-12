"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check, ExternalLink, KeyRound, Loader2, PhoneIncoming, PhoneMissed,
  PhoneOutgoing, RefreshCw, RotateCw, Unplug, Volume2, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { exotelApi, getPublicApiOrigin, rotateWebhookKey } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { Confirm, CopyField, DetailShell, Empty, LoadError, Panel, Rows, Saving, Status, ago, useIntegration, when } from "./shared";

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

export function ExotelDetail() {
  const { state, data, busy, load, save, test, remove } = useIntegration("exotel");

  const [f, setF] = useState(null);
  const [freshCdrUrl, setFreshCdrUrl] = useState("");
  const [rotating, setRotating] = useState(false);

  const [calls, setCalls] = useState([]);
  const [loadingCalls, setLoadingCalls] = useState(false);

  useEffect(() => {
    if (!data) return;
    const c = data.config || {};
    setF({
      accountSid: c.accountSid || "",
      apiKey: c.apiKey || "",
      apiToken: "",
      subdomain: c.subdomain || "api.in.exotel.com",
      callerId: c.callerId || "",
    });
  }, [data]);

  const loadCalls = useCallback(async () => {
    setLoadingCalls(true);
    try {
      const res = await exotelApi.recentCalls(10);
      const list = Array.isArray(res) ? res : (res?.content || []);
      setCalls(list);
    } catch {
      setCalls([]);
    } finally {
      setLoadingCalls(false);
    }
  }, []);

  useEffect(() => {
    if (state === "ready") loadCalls();
  }, [state, loadCalls]);

  const tokenSaved = !!data?.secretHints?.apiToken;
  const credsSaved = !!(f?.accountSid && f?.apiKey && tokenSaved);
  const hasCdr = !!data?.webhookKeyHint || !!freshCdrUrl;
  const statusCallbackUrl = `${getPublicApiOrigin()}/api/webhooks/exotel/call-status`;

  const fullMaskedCdr = useMemo(() => {
    if (!data?.webhookUrlMasked) return "";
    return data.webhookUrlMasked.startsWith("http")
      ? data.webhookUrlMasked
      : `${getPublicApiOrigin()}${data.webhookUrlMasked}`;
  }, [data?.webhookUrlMasked]);

  const setField = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!f) return;
    const payload = {
      accountSid: f.accountSid.trim(),
      apiKey: f.apiKey.trim(),
      subdomain: f.subdomain.trim() || "api.in.exotel.com",
      callerId: f.callerId.trim(),
    };
    if (f.apiToken.trim()) payload.apiToken = f.apiToken.trim();
    const ok = await save({ config: payload }, "Exotel credentials saved");
    if (ok) setF((s) => ({ ...s, apiToken: "" }));
  };

  const handleRotateCdr = async () => {
    setRotating(true);
    try {
      const r = await rotateWebhookKey("exotel");
      const rawUrl = r?.webhookUrl || r?.url || "";
      setFreshCdrUrl(rawUrl.startsWith("http") ? rawUrl : `${getPublicApiOrigin()}${rawUrl}`);
      toast.success("Inbound Exotel CDR / Passthru URL generated!", {
        description: "Paste this URL into your Exotel App Bazaar Connect/Passthru applet.",
      });
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not generate Exotel CDR URL");
    } finally {
      setRotating(false);
    }
  };

  const toggleEnabled = (on) => save({ enabled: on, config: {} }, on ? "Exotel click-to-call turned on" : "Exotel click-to-call paused");

  return (
    <DetailShell
      integrationKey="exotel"
      title="Exotel Cloud Telephony"
      status={data?.status}
      description="Multi-tenant Click-to-Call bridge (Agent phone -> Customer) powered by your Exotel ExoPhone, with automatic call recording sync and inbound Passthru lead capture."
      testMessage={data?.lastTestMessage}
      testedAt={data?.lastTestedAt}
      testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && f && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggleEnabled} disabled={!!busy} />
            Click-to-Call
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || !credsSaved} title={!credsSaved ? "Save Account SID, API Key & API Token first" : undefined}>
            <Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection
          </Button>
          {data.configured && (
            <Confirm
              trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Exotel Cloud Telephony?"
              action="Disconnect"
              onConfirm={async () => { await remove(); setFreshCdrUrl(""); }}
              description="Deletes Exotel API credentials and revokes your inbound CDR webhook. Historical call logs are kept."
            />
          )}
        </>
      )}
    >
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load Exotel settings." onRetry={load} />}
      {state === "ready" && f && (
        <>
          <section aria-labelledby="exo-steps-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="exo-steps-h" className="sr-only">Setup progress</h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Step n={1} done={credsSaved} title="Add Exotel API keys" hint="Account SID, API Key, Token & ExoPhone." />
              <Step n={2} done={data?.lastTestStatus === "OK"} title="Verify API handshake" hint="Live GET /v1/Accounts/{SID}.json verification." />
              <Step n={3} done={hasCdr} title="Inbound CDR webhook" hint="Captures inbound answered & missed calls." />
              <Step n={4} done={!!data.enabled && credsSaved} title="Bridge dialing live" hint="Click Call in any Lead rings your phone first." />
            </ol>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {/* Left column: Credentials + Webhooks */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="exo-creds"
                title="Exotel API credentials"
                description="Find your Account SID, API Key, API Token, and cluster subdomain in my.exotel.com -> Settings -> API Settings."
                action={<Status tone={credsSaved ? "success" : "muted"}>{credsSaved ? "Credentials saved" : "Incomplete"}</Status>}
              >
                <form onSubmit={handleSave} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="exo-sid" className="text-xs">Account SID</Label>
                      <Input id="exo-sid" value={f.accountSid} onChange={setField("accountSid")} placeholder="e.g. yourcompany1" className="h-8 font-mono text-xs" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="exo-sub" className="text-xs">API Cluster Subdomain</Label>
                      <Select value={f.subdomain === "api.exotel.com" || f.subdomain === "api.in.exotel.com" ? f.subdomain : "custom"}
                        onValueChange={(v) => v !== "custom" && setF((s) => ({ ...s, subdomain: v }))}>
                        <SelectTrigger id="exo-sub" className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="api.in.exotel.com">api.in.exotel.com (Mumbai / India)</SelectItem>
                          <SelectItem value="api.exotel.com">api.exotel.com (Singapore / Global)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="exo-key" className="text-xs">API Key</Label>
                      <Input id="exo-key" value={f.apiKey} onChange={setField("apiKey")} placeholder="Exotel API Key" className="h-8 font-mono text-xs" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="exo-tok" className="text-xs">API Token</Label>
                      <Input id="exo-tok" type="password" autoComplete="new-password" value={f.apiToken} onChange={setField("apiToken")}
                        placeholder={tokenSaved ? `Saved (${data.secretHints.apiToken}). Leave blank to keep` : "Paste API Token"}
                        className="h-8 font-mono text-xs" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="exo-caller" className="text-xs">Caller ID (ExoPhone Virtual Number)</Label>
                    <Input id="exo-caller" value={f.callerId} onChange={setField("callerId")} placeholder="e.g. 08045678901 or 02248901234" className="h-8 font-mono text-xs" required />
                    <p className="text-2xs text-muted-foreground">
                      Each sales rep must also have their mobile number saved in User Profile so Exotel bridges Leg A to them cleanly.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="submit" size="sm" disabled={!!busy}>
                      <Saving on={busy === "save"} /> Save credentials
                    </Button>
                    <a href="https://my.exotel.com/apisettings/site#api-settings" target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Open Exotel API Settings <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                </form>
              </Panel>

              <Panel
                id="exo-webhooks"
                title="Inbound Passthru & Status Callbacks"
                description="Outbound click-to-call status updates work automatically; add the CDR URL below to Exotel App Bazaar to log inbound & missed calls."
                action={<Status tone={hasCdr ? "success" : "muted"}>{hasCdr ? (freshCdrUrl ? "New URL ready" : "Configured") : "Optional"}</Status>}
              >
                <div className="space-y-3">
                  {freshCdrUrl ? (
                    <CopyField label="Inbound Exotel Passthru / Connect CDR URL (GET & POST)" value={freshCdrUrl} />
                  ) : fullMaskedCdr ? (
                    <CopyField label="Inbound CDR URL (masked for security)" value={fullMaskedCdr} canCopy={false} />
                  ) : (
                    <p className="text-xs text-muted-foreground">Generate an inbound CDR webhook URL to automatically log incoming &amp; missed calls as CRM leads.</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {hasCdr ? (
                      <Confirm
                        trigger={
                          <Button type="button" variant="outline" size="sm" disabled={rotating}>
                            <RotateCw className={cn("h-3.5 w-3.5", rotating && "animate-spin")} />
                            Rotate CDR URL
                          </Button>
                        }
                        title="Rotate Exotel CDR webhook URL?"
                        action="Generate new URL"
                        destructive={false}
                        onConfirm={handleRotateCdr}
                        description="Update the Passthru URL inside Exotel App Bazaar after rotating."
                      />
                    ) : (
                      <Button type="button" size="sm" onClick={handleRotateCdr} disabled={rotating}>
                        {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <KeyRound className="h-3.5 w-3.5 mr-1" />}
                        Generate Inbound CDR URL
                      </Button>
                    )}
                  </div>

                  <div className="border-t border-border pt-3">
                    <CopyField label="Automatic Outbound StatusCallback (handled for you)" value={statusCallbackUrl} />
                  </div>
                </div>
              </Panel>
            </div>

            {/* Right column: Recent Cloud Calls & Recordings */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="exo-calls"
                title="Recent cloud calls & recordings"
                description="Latest outbound bridge calls and inbound CDR events recorded in this workspace."
                action={
                  <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={loadCalls} aria-label="Refresh call logs">
                    <RefreshCw className={loadingCalls ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
                  </Button>
                }
              >
                {loadingCalls ? (
                  <Rows count={4} />
                ) : calls.length === 0 ? (
                  <Empty>No cloud telephony calls logged yet. Click Call inside any Lead profile to place an Exotel bridge call.</Empty>
                ) : (
                  <ul className="divide-y divide-border border-y border-border">
                    {calls.map((c) => {
                      const inbound = c.direction === "INBOUND";
                      const missed = c.status === "NO_ANSWER" || c.status === "BUSY" || c.status === "FAILED";
                      const Icon = inbound ? (missed ? PhoneMissed : PhoneIncoming) : PhoneOutgoing;
                      const tone = c.status === "COMPLETED" ? "success" : missed ? "destructive" : "info";
                      return (
                        <li key={c.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Icon className={cn("h-4 w-4 mt-0.5 shrink-0", missed ? "text-destructive" : "text-muted-foreground")} aria-hidden />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                {c.customerId ? (
                                  <Link href={`/leads/active/${c.customerId}`} className="font-medium text-foreground hover:underline truncate">
                                    {c.customerName || c.toNumber || c.fromNumber}
                                  </Link>
                                ) : (
                                  <span className="font-medium text-foreground">{c.toNumber || c.fromNumber}</span>
                                )}
                                <Status tone={tone}>{c.status}</Status>
                              </div>
                              <p className="text-2xs text-muted-foreground mt-0.5 tabular-nums">
                                {c.direction} · {c.agentName || "Unassigned"} · {when(c.initiatedAt || c.createdAt)}
                                {c.durationSeconds != null ? ` · ${c.durationSeconds}s` : ""}
                              </p>
                            </div>
                          </div>
                          {c.recordingUrl && (
                            <Button asChild size="sm" variant="outline" className="h-7 text-2xs shrink-0">
                              <a href={c.recordingUrl} target="_blank" rel="noreferrer">
                                <Volume2 className="h-3 w-3 mr-1" /> Recording
                              </a>
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </DetailShell>
  );
}
