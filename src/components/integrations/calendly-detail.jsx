"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar, CalendarCheck2, Check, ExternalLink, KeyRound, Loader2,
  LogIn, RefreshCw, RotateCw, Send, Unplug, Webhook, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { calendlyApi, getPublicApiOrigin, rotateWebhookKey, simulateLead } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { DeliveryLog } from "./delivery-log";
import {
  Confirm, CopyField, DetailShell, Empty, LoadError, Panel, Rows, Saving, Status, ago, useIntegration, when,
} from "./shared";

const PATH = "/integrations/calendly";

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

export function CalendlyDetail() {
  const router = useRouter();
  const { state, data, busy, load, save, test, remove } = useIntegration("calendly");

  const [f, setF] = useState(null);
  const [freshUrl, setFreshUrl] = useState("");
  const [rotating, setRotating] = useState(false);

  // Calendly PAT & subscriptions
  const [verifyingPat, setVerifyingPat] = useState(false);
  const [calInfo, setCalInfo] = useState(null);
  const [subs, setSubs] = useState([]);
  const [subScope, setSubScope] = useState("organization");
  const [subscribing, setSubscribing] = useState(false);

  // Google Calendar OAuth
  const [redirectUri, setRedirectUri] = useState("");
  const [signingGoogle, setSigningGoogle] = useState(false);
  const [gCalendars, setGCalendars] = useState([]);
  const [gEvents, setGEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Simulator
  const [simForm, setSimForm] = useState({
    name: "Deepak Choudhary",
    phone: "+919899112233",
    email: "deepak.c@outlook.com",
    city: "Gurugram",
    eventName: "30 Min Site Visit — Skyline Residences",
    startTime: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  });
  const [simBusy, setSimBusy] = useState(false);
  const [simResult, setSimResult] = useState(null);

  const handledOAuth = useRef(false);

  useEffect(() => {
    setRedirectUri(window.location.origin + PATH);
  }, []);

  useEffect(() => {
    if (!data) return;
    const c = data.config || {};
    setF({
      apiToken: "",
      webhookSigningKey: "",
      googleClientId: c.googleClientId || "",
      googleClientSecret: "",
      googleCalendarId: c.googleCalendarId || "primary",
    });
  }, [data]);

  const loadGoogleExtras = useCallback(async () => {
    if (!data?.secretHints?.googleRefreshToken) {
      setGCalendars([]);
      setGEvents([]);
      return;
    }
    setLoadingEvents(true);
    try {
      const [cals, evs] = await Promise.all([
        calendlyApi.listGoogleCalendars().catch(() => []),
        calendlyApi.listGoogleEvents(data?.config?.googleCalendarId || "primary", 6).catch(() => []),
      ]);
      setGCalendars(Array.isArray(cals) ? cals : []);
      setGEvents(Array.isArray(evs) ? evs : []);
    } finally {
      setLoadingEvents(false);
    }
  }, [data?.secretHints?.googleRefreshToken, data?.config?.googleCalendarId]);

  useEffect(() => {
    loadGoogleExtras();
  }, [loadGoogleExtras]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (handledOAuth.current || (!q.get("code") && !q.get("error"))) return;
    handledOAuth.current = true;
    router.replace(PATH);
    if (q.get("error")) {
      toast.error(q.get("error") === "access_denied" ? "Google Calendar sign-in cancelled" : "Google sign-in failed");
      return;
    }
    setSigningGoogle(true);
    calendlyApi.completeGoogleOAuth(q.get("code"), q.get("state"))
      .then((res) => {
        toast.success(res?.email ? `Google Calendar connected (${res.email})` : "Google Calendar connected");
        return load();
      })
      .catch((e) => toast.error(e?.message || "Could not complete Google Calendar sign-in"))
      .finally(() => setSigningGoogle(false));
  }, [load, router]);

  const patSaved = !!data?.secretHints?.apiToken;
  const signingKeySaved = !!data?.secretHints?.webhookSigningKey;
  const googleConnected = !!data?.secretHints?.googleRefreshToken;
  const googleSecretSaved = !!data?.secretHints?.googleClientSecret;
  const hasWebhook = !!data?.webhookKeyHint || !!freshUrl;

  const fullMaskedUrl = useMemo(() => {
    if (!data?.webhookUrlMasked) return "";
    return data.webhookUrlMasked.startsWith("http")
      ? data.webhookUrlMasked
      : `${getPublicApiOrigin()}${data.webhookUrlMasked}`;
  }, [data?.webhookUrlMasked]);

  const setField = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const handleRotateWebhook = async () => {
    setRotating(true);
    try {
      const r = await rotateWebhookKey("calendly");
      const rawUrl = r?.webhookUrl || r?.url || "";
      const full = rawUrl.startsWith("http") ? rawUrl : `${getPublicApiOrigin()}${rawUrl}`;
      setFreshUrl(full);
      toast.success("Calendly webhook URL issued", {
        description: "Copy or auto-subscribe it now — the raw key is only shown once.",
      });
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not generate webhook URL");
    } finally {
      setRotating(false);
    }
  };

  const handleVerifyPat = async () => {
    if (!f) return;
    if (!f.apiToken && !patSaved) return toast.error("Paste your Calendly Personal Access Token first");
    if (f.apiToken.trim()) {
      const ok = await save({ config: { apiToken: f.apiToken.trim() } }, "Token saved");
      if (!ok) return;
      setF((s) => ({ ...s, apiToken: "" }));
    }
    setVerifyingPat(true);
    try {
      const res = await calendlyApi.verifyToken();
      setCalInfo(res);
      toast.success(`Verified Calendly account: ${res?.name || "Connected"}`);
      const list = await calendlyApi.listSubscriptions().catch(() => []);
      setSubs(Array.isArray(list) ? list : []);
      await load();
    } catch (e) {
      toast.error(e?.message || "Calendly rejected the token");
    } finally {
      setVerifyingPat(false);
    }
  };

  const handleAutoSubscribe = async () => {
    setSubscribing(true);
    try {
      const res = await calendlyApi.createSubscription(subScope, freshUrl || null);
      if (res?.webhookUrl) {
        const u = res.webhookUrl;
        setFreshUrl(u.startsWith("http") ? u : `${getPublicApiOrigin()}${u}`);
      }
      toast.success("Calendly webhook subscribed!", {
        description: res?.signingKeySaved
          ? "Webhook & HMAC signing key saved automatically."
          : "Webhook active on Calendly.",
      });
      const list = await calendlyApi.listSubscriptions().catch(() => []);
      setSubs(Array.isArray(list) ? list : []);
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not subscribe webhook on Calendly");
    } finally {
      setSubscribing(false);
    }
  };

  const handleSaveCalendlyCreds = async (e) => {
    e.preventDefault();
    if (!f) return;
    const payload = {};
    if (f.apiToken.trim()) payload.apiToken = f.apiToken.trim();
    if (f.webhookSigningKey.trim()) payload.webhookSigningKey = f.webhookSigningKey.trim();
    const ok = await save({ config: payload }, "Calendly settings saved");
    if (ok) setF((s) => ({ ...s, apiToken: "", webhookSigningKey: "" }));
  };

  const handleConnectGoogle = async () => {
    if (!f) return;
    setSigningGoogle(true);
    try {
      const payload = {
        googleClientId: f.googleClientId.trim(),
        googleCalendarId: f.googleCalendarId || "primary",
      };
      if (f.googleClientSecret.trim()) payload.googleClientSecret = f.googleClientSecret.trim();
      const ok = await save({ config: payload }, "Google credentials saved");
      if (!ok) { setSigningGoogle(false); return; }
      const { url } = await calendlyApi.startGoogleOAuth(redirectUri);
      window.location.href = url;
    } catch (e) {
      toast.error(e?.message || "Could not start Google Calendar sign-in");
      setSigningGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    try {
      await calendlyApi.disconnectGoogleOAuth();
      toast.success("Google Calendar disconnected");
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not disconnect Google Calendar");
    }
  };

  const handleSimulateBooking = async (e) => {
    e.preventDefault();
    setSimBusy(true);
    setSimResult(null);
    try {
      const isoStart = simForm.startTime ? new Date(simForm.startTime).toISOString() : new Date(Date.now() + 86400000).toISOString();
      const res = await simulateLead("calendly", {
        event: "invitee.created",
        payload: {
          uri: `https://api.calendly.com/scheduled_events/sim-${Date.now()}/invitees/inv-sim`,
          name: simForm.name,
          email: simForm.email,
          text_reminder_number: simForm.phone,
          reschedule_url: "https://calendly.com/reschedules/demo",
          cancel_url: "https://calendly.com/cancellations/demo",
          questions_and_answers: [
            { question: "Phone Number", answer: simForm.phone },
            { question: "City", answer: simForm.city },
            { question: "Interested Property", answer: simForm.eventName },
          ],
          scheduled_event: {
            name: simForm.eventName,
            start_time: isoStart,
            location: {
              type: "google_conference",
              join_url: "https://meet.google.com/demo-calendly-sim",
            },
          },
        },
      });
      setSimResult(res);
      toast.success("Test Calendly booking processed — lead + Site Visit scheduled!");
      await load();
    } catch (err) {
      toast.error(err?.message || "Simulation failed");
    } finally {
      setSimBusy(false);
    }
  };

  const toggleEnabled = (on) => save({ enabled: on, config: {} }, on ? "Calendly booking capture turned on" : "Calendly capture paused");

  return (
    <DetailShell
      integrationKey="calendly"
      title="Calendly & Google Calendar"
      status={data?.status}
      description="Turns Calendly discovery & site-visit bookings into CRM leads, advances stage automatically, creates follow-up tasks, and optionally syncs with Google Calendar."
      testMessage={data?.lastTestMessage}
      testedAt={data?.lastTestedAt}
      testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && f && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggleEnabled} disabled={!!busy} />
            Capture bookings
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || (!hasWebhook && !patSaved && !googleConnected)}>
            <Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection
          </Button>
          {data.configured && (
            <Confirm
              trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Calendly & Google Calendar?"
              action="Disconnect"
              onConfirm={async () => { await remove(); setFreshUrl(""); setCalInfo(null); }}
              description="Deletes the Calendly webhook key, tokens, and Google Calendar sign-in for this workspace."
            />
          )}
        </>
      )}
    >
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load Calendly settings." onRetry={load} />}
      {state === "ready" && f && (
        <>
          <section aria-labelledby="cal-steps-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="cal-steps-h" className="sr-only">Setup progress</h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Step n={1} done={hasWebhook} title="Generate webhook URL" hint="Per-workspace endpoint for Calendly events." />
              <Step n={2} done={patSaved || !!data?.lastEventAt} title="Connect Calendly" hint="Auto-subscribe with PAT or paste URL in Calendly." />
              <Step n={3} done={googleConnected} title="Connect Google Calendar" hint="Optional OAuth to inspect team calendar slots." />
              <Step n={4} done={!!data.enabled && (hasWebhook || googleConnected)} title="Booking sync active" hint="invitee.created & invitee.canceled auto-update CRM." />
            </ol>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="min-w-0 space-y-4">
              {/* Calendly Webhook + Auto-Subscribe */}
              <Panel
                id="cal-webhook"
                title="Calendly booking webhook"
                description="Receives invitee.created (creates/updates lead, assigns host by email, schedules Site Visit task) and invitee.canceled (cancels task cleanly)."
                action={<Status tone={hasWebhook ? "success" : "muted"}>{hasWebhook ? (freshUrl ? "New URL ready" : "Configured") : "Not generated"}</Status>}
              >
                <div className="space-y-3">
                  {freshUrl ? (
                    <CopyField label="Active Webhook URL (copy or auto-subscribe below)" value={freshUrl} />
                  ) : fullMaskedUrl ? (
                    <div className="space-y-1.5">
                      <CopyField label="Current Webhook URL (masked for security)" value={fullMaskedUrl} canCopy={false} />
                      <p className="text-xs text-muted-foreground">
                        The full secret key was shown once when created. Need to paste it again or subscribe a new webhook? Generate a fresh URL below.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No webhook URL generated yet for this workspace.</p>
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
                        title="Rotate Calendly webhook URL?"
                        action="Generate new URL"
                        destructive={false}
                        onConfirm={handleRotateWebhook}
                        description="The previous webhook URL stops accepting events immediately. Use Auto-subscribe below or update it in Calendly."
                      />
                    ) : (
                      <Button type="button" size="sm" onClick={handleRotateWebhook} disabled={rotating}>
                        {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                        Generate webhook URL
                      </Button>
                    )}
                    <a href="https://calendly.com/integrations/webhooks" target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Calendly Webhooks <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                </div>

                <form onSubmit={handleSaveCalendlyCreds} className="space-y-3 border-t border-border pt-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="cal-pat" className="text-xs">Calendly Personal Access Token <span className="text-muted-foreground">(recommended)</span></Label>
                    <Input id="cal-pat" type="password" autoComplete="new-password" value={f.apiToken} onChange={setField("apiToken")}
                      placeholder={patSaved ? `Saved (${data.secretHints.apiToken}). Leave blank to keep it` : "eyJraWQi... from Calendly Integrations -> API & Webhooks"}
                      className="h-8 font-mono text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="cal-sig" className="text-xs">Webhook Signing Key <span className="text-muted-foreground">(auto-filled if auto-subscribed)</span></Label>
                    <Input id="cal-sig" type="password" autoComplete="new-password" value={f.webhookSigningKey} onChange={setField("webhookSigningKey")}
                      placeholder={signingKeySaved ? `Saved (${data.secretHints.webhookSigningKey}). Verifies Calendly-Webhook-Signature` : "Optional HMAC signing key"}
                      className="h-8 font-mono text-xs" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" size="sm" variant="outline" disabled={!!busy}>
                      <Saving on={busy === "save"} /> Save tokens
                    </Button>
                    <Button type="button" size="sm" variant="secondary" onClick={handleVerifyPat} disabled={verifyingPat || (!f.apiToken && !patSaved)}>
                      {verifyingPat && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />} Verify PAT &amp; Event Types
                    </Button>
                  </div>

                  {(patSaved || calInfo) && (
                    <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2.5">
                      {calInfo && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-foreground">{calInfo.name} <span className="text-muted-foreground">({calInfo.email})</span></span>
                          <span className="text-muted-foreground">{calInfo.eventTypeCount || 0} active event type(s)</span>
                        </div>
                      )}
                      {calInfo?.eventTypes?.length > 0 && (
                        <ul className="space-y-1 text-xs">
                          {calInfo.eventTypes.slice(0, 4).map((et) => (
                            <li key={et.slug || et.name} className="flex items-center justify-between gap-2 text-muted-foreground">
                              <span className="truncate text-foreground">{et.name} ({et.duration}m)</span>
                              {et.schedulingUrl && (
                                <a href={et.schedulingUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline shrink-0">Booking link</a>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Select value={subScope} onValueChange={setSubScope}>
                          <SelectTrigger className="h-8 w-36 text-xs" aria-label="Calendly webhook scope"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="organization">Organization</SelectItem>
                            <SelectItem value="user">Current User</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button type="button" size="sm" onClick={handleAutoSubscribe} disabled={subscribing}>
                          {subscribing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Webhook className="h-3.5 w-3.5 mr-1" />}
                          Auto-Subscribe Webhook
                        </Button>
                      </div>
                      {subs.length > 0 && (
                        <p className="text-2xs text-muted-foreground">
                          {subs.length} active Calendly subscription(s) found on this account.
                        </p>
                      )}
                    </div>
                  )}
                </form>
              </Panel>

              {/* Google Calendar OAuth Sync */}
              <Panel
                id="cal-google"
                title="Google Calendar OAuth sync"
                description="Connect Google Calendar to browse upcoming site visits & discovery calls alongside Calendly bookings."
                action={<Status tone={googleConnected ? "success" : "muted"}>{googleConnected ? (data.config?.googleConnectedEmail || "Connected") : "Not connected"}</Status>}
              >
                <div className="space-y-3">
                  <CopyField label="Authorised redirect URI (add to Google Cloud OAuth client)" value={redirectUri} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="cal-gid" className="text-xs">Google OAuth Client ID</Label>
                      <Input id="cal-gid" value={f.googleClientId} onChange={setField("googleClientId")} placeholder="…apps.googleusercontent.com" className="h-8 font-mono text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cal-gsec" className="text-xs">Google OAuth Client Secret</Label>
                      <Input id="cal-gsec" type="password" autoComplete="new-password" value={f.googleClientSecret} onChange={setField("googleClientSecret")}
                        placeholder={googleSecretSaved ? `Saved (${data.secretHints.googleClientSecret})` : "GOCSPX-..."}
                        className="h-8 font-mono text-xs" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" onClick={handleConnectGoogle}
                      disabled={signingGoogle || !!busy || !f.googleClientId.trim() || (!googleSecretSaved && !f.googleClientSecret.trim())}>
                      <Saving on={signingGoogle} />{!signingGoogle && <LogIn />}
                      {googleConnected ? "Reconnect Google Calendar" : "Save & Connect Google Calendar"}
                    </Button>
                    {googleConnected && (
                      <Button type="button" variant="outline" size="sm" onClick={handleDisconnectGoogle}>
                        Disconnect Google
                      </Button>
                    )}
                  </div>

                  {googleConnected && (
                    <div className="space-y-3 border-t border-border pt-3">
                      <div className="flex flex-wrap items-end gap-2">
                        <div className="flex-1 min-w-[200px] space-y-1">
                          <Label htmlFor="cal-gcal" className="text-xs">Default Google Calendar</Label>
                          <Select value={f.googleCalendarId || "primary"} onValueChange={(v) => setF((s) => ({ ...s, googleCalendarId: v }))}>
                            <SelectTrigger id="cal-gcal" className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="primary">Primary Calendar</SelectItem>
                              {gCalendars.map((c) => (
                                <SelectItem key={c.id} value={c.id}>{c.summary} {c.primary ? "(Primary)" : ""}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={() => save({ config: { googleCalendarId: f.googleCalendarId } }, "Default calendar saved")}>
                          Save calendar
                        </Button>
                        <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={loadGoogleExtras} aria-label="Refresh Google Calendar events">
                          <RefreshCw className={loadingEvents ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
                        </Button>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-foreground">Upcoming Calendar Events</p>
                        {loadingEvents ? (
                          <Rows count={2} />
                        ) : gEvents.length === 0 ? (
                          <Empty>No upcoming events on this calendar.</Empty>
                        ) : (
                          <ul className="divide-y divide-border rounded-md border border-border">
                            {gEvents.map((ev) => (
                              <li key={ev.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                                <div className="min-w-0">
                                  <p className="font-medium text-foreground truncate">{ev.summary}</p>
                                  <p className="text-2xs text-muted-foreground">{when(ev.start)}</p>
                                </div>
                                {ev.meetLink && (
                                  <a href={ev.meetLink} target="_blank" rel="noreferrer" className="text-primary hover:underline shrink-0">Meet</a>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </Panel>
            </div>

            {/* Right column: Test Booking + Delivery Log */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="cal-sim"
                title="Test booking pipeline"
                description="Runs a sample Calendly invitee.created webhook through the real lead matcher, Site Visit scheduler, and stage workflow."
              >
                <form onSubmit={handleSimulateBooking} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="sim-name" className="text-xs">Invitee Name</Label>
                      <Input id="sim-name" value={simForm.name} onChange={(e) => setSimForm((s) => ({ ...s, name: e.target.value }))} className="h-8 text-xs" required />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sim-phone" className="text-xs">Phone (SMS / Q&amp;A)</Label>
                      <Input id="sim-phone" value={simForm.phone} onChange={(e) => setSimForm((s) => ({ ...s, phone: e.target.value }))} className="h-8 text-xs" required />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sim-email" className="text-xs">Email</Label>
                      <Input id="sim-email" type="email" value={simForm.email} onChange={(e) => setSimForm((s) => ({ ...s, email: e.target.value }))} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sim-city" className="text-xs">City</Label>
                      <Input id="sim-city" value={simForm.city} onChange={(e) => setSimForm((s) => ({ ...s, city: e.target.value }))} className="h-8 text-xs" />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="sim-ev" className="text-xs">Event Type / Property</Label>
                      <Input id="sim-ev" value={simForm.eventName} onChange={(e) => setSimForm((s) => ({ ...s, eventName: e.target.value }))} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sim-at" className="text-xs">Scheduled Slot</Label>
                      <Input id="sim-at" type="datetime-local" value={simForm.startTime} onChange={(e) => setSimForm((s) => ({ ...s, startTime: e.target.value }))} className="h-8 text-xs" />
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={simBusy}>
                    {simBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Send className="h-3.5 w-3.5 mr-1" />}
                    Simulate Calendly Booking
                  </Button>
                </form>

                {simResult && (
                  <div className="rounded-md border border-success/40 bg-success/5 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <CalendarCheck2 className="h-4 w-4 text-success" />
                      Lead &amp; Site Visit created ({simResult.stage || "SITE_VISIT_SCHEDULED"})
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
                source="calendly"
                title="Booking webhook deliveries"
                description="Recent invitee.created and invitee.canceled events processed by this workspace."
                emptyText="No Calendly bookings received yet."
              />
            </div>
          </div>
        </>
      )}
    </DetailShell>
  );
}
