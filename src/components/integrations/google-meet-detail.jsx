"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Check, ExternalLink, Loader2, LogIn, RefreshCw, Unplug, Video, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { googleMeetApi } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { Confirm, CopyButton, CopyField, DetailShell, Empty, LoadError, Panel, Rows, Saving, Status, useIntegration, when } from "./shared";

const PATH = "/integrations/google_meet";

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

function defaultStartLocal() {
  const d = new Date(Date.now() + 15 * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function GoogleMeetDetail() {
  const router = useRouter();
  const { state, data, busy, load, save, test, remove } = useIntegration("google_meet");

  const [f, setF] = useState(null);
  const [redirectUri, setRedirectUri] = useState("");
  const [signing, setSigning] = useState(false);
  const [calendars, setCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Instant Meet Sandbox
  const [meetTitle, setMeetTitle] = useState("Product Demo — SmoothSales CRM");
  const [meetStart, setMeetStart] = useState("");
  const [meetDuration, setMeetDuration] = useState("30");
  const [creatingMeet, setCreatingMeet] = useState(false);
  const [createdMeet, setCreatedMeet] = useState(null);

  const handledOAuth = useRef(false);

  useEffect(() => {
    setRedirectUri(window.location.origin + PATH);
    setMeetStart(defaultStartLocal());
  }, []);

  useEffect(() => {
    if (!data) return;
    const c = data.config || {};
    setF({
      clientId: c.clientId || "",
      clientSecret: "",
      defaultCalendarId: c.defaultCalendarId || "primary",
    });
  }, [data]);

  const signedIn = !!data?.secretHints?.refreshToken;
  const secretSaved = !!data?.secretHints?.clientSecret;
  const ready = signedIn && !!data?.enabled;

  const loadWorkspaceData = useCallback(async () => {
    if (!signedIn) {
      setCalendars([]);
      setEvents([]);
      return;
    }
    setLoadingEvents(true);
    try {
      const [cals, evs] = await Promise.all([
        googleMeetApi.listCalendars().catch(() => []),
        googleMeetApi.listEvents(data?.config?.defaultCalendarId || "primary", 8).catch(() => []),
      ]);
      setCalendars(Array.isArray(cals) ? cals : []);
      setEvents(Array.isArray(evs) ? evs : []);
    } finally {
      setLoadingEvents(false);
    }
  }, [signedIn, data?.config?.defaultCalendarId]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (handledOAuth.current || (!q.get("code") && !q.get("error"))) return;
    handledOAuth.current = true;
    router.replace(PATH);
    if (q.get("error")) {
      toast.error(q.get("error") === "access_denied" ? "Google sign-in was cancelled" : "Google sign-in failed");
      return;
    }
    setSigning(true);
    googleMeetApi.completeOAuth(q.get("code"), q.get("state"))
      .then((res) => {
        toast.success(res?.email ? `Connected Google Meet (${res.email})` : "Google Meet connected");
        return load();
      })
      .catch((e) => toast.error(e?.message || "Could not complete Google Meet authorization"))
      .finally(() => setSigning(false));
  }, [load, router]);

  const setField = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const handleSaveAndSignIn = async () => {
    if (!f) return;
    setSigning(true);
    try {
      const payload = {
        clientId: f.clientId.trim(),
        defaultCalendarId: f.defaultCalendarId || "primary",
      };
      if (f.clientSecret.trim()) payload.clientSecret = f.clientSecret.trim();
      const ok = await save({ config: payload }, "OAuth client saved");
      if (!ok) { setSigning(false); return; }
      const { url } = await googleMeetApi.startOAuth(redirectUri);
      window.location.href = url;
    } catch (e) {
      toast.error(e?.message || "Could not start Google OAuth flow");
      setSigning(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await googleMeetApi.disconnectOAuth();
      toast.success("Signed out of Google Meet");
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not sign out");
    }
  };

  const handleCreateMeet = async (e) => {
    e.preventDefault();
    setCreatingMeet(true);
    setCreatedMeet(null);
    try {
      const isoStart = meetStart ? new Date(meetStart).toISOString() : new Date(Date.now() + 300000).toISOString();
      const res = await googleMeetApi.createMeeting({
        summary: meetTitle.trim() || "SmoothSales Discovery Call",
        startTime: isoStart,
        durationMinutes: Number(meetDuration) || 30,
        calendarId: f?.defaultCalendarId || "primary",
        createReminder: false,
      });
      setCreatedMeet(res);
      toast.success("Google Meet link created!");
      await loadWorkspaceData();
    } catch (err) {
      toast.error(err?.message || "Could not generate Google Meet link");
    } finally {
      setCreatingMeet(false);
    }
  };

  const toggleEnabled = (on) => save({ enabled: on, config: {} }, on ? "Google Meet enabled for sales reps" : "Google Meet paused");

  return (
    <DetailShell
      integrationKey="google_meet"
      title="Google Meet"
      status={data?.status}
      description="Authorizes Google Calendar Conferencing via OAuth 2.0 so sales reps can create instant 1-click Google Meet links directly inside any Lead profile."
      testMessage={data?.lastTestMessage}
      testedAt={data?.lastTestedAt}
      testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && f && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggleEnabled} disabled={!!busy || (!data.enabled && !signedIn)} />
            Enable Meet links
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || !signedIn} title={!signedIn ? "Authorize Google first" : undefined}>
            <Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection
          </Button>
          {data.configured && (
            <Confirm
              trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Google Meet?"
              action="Disconnect"
              onConfirm={async () => { await remove(); setCreatedMeet(null); }}
              description="Removes saved OAuth credentials and revokes meeting link generation for reps."
            />
          )}
        </>
      )}
    >
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load Google Meet settings." onRetry={load} />}
      {state === "ready" && f && (
        <>
          <section aria-labelledby="gm-steps-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="gm-steps-h" className="sr-only">Setup progress</h2>
            <ol className="grid gap-4 sm:grid-cols-3">
              <Step n={1} done={!!f.clientId && secretSaved} title="Configure Google OAuth client" hint="Enable Google Calendar API in Google Cloud Console." />
              <Step n={2} done={signedIn} title="Authorize Google account" hint="Grants calendar.events scope to attach Meet links." />
              <Step n={3} done={ready} title="Ready in Lead Profiles" hint="Sales reps click Meet inside Leads to schedule & invite." />
            </ol>
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-2">
            {/* Left column: OAuth Credentials + Calendar Selector */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="gm-oauth"
                title="Google OAuth 2.0 connection"
                description="Create a Web Application OAuth client in Google Cloud, enable the Google Calendar API, and whitelist the Redirect URI below."
                action={<Status tone={signedIn ? "success" : "muted"}>{signedIn ? (data.config?.connectedEmail || "Authorized") : "Not signed in"}</Status>}
              >
                <div className="space-y-3">
                  <CopyField label="Authorised redirect URI" value={redirectUri} />
                  <div className="space-y-1.5">
                    <Label htmlFor="gm-cid" className="text-xs">OAuth Client ID</Label>
                    <Input id="gm-cid" value={f.clientId} onChange={setField("clientId")} placeholder="…apps.googleusercontent.com" className="h-8 font-mono text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gm-csec" className="text-xs">OAuth Client Secret</Label>
                    <Input id="gm-csec" type="password" autoComplete="new-password" value={f.clientSecret} onChange={setField("clientSecret")}
                      placeholder={secretSaved ? `Saved (${data.secretHints.clientSecret}). Leave blank to keep` : "GOCSPX-..."}
                      className="h-8 font-mono text-xs" />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="button" size="sm" onClick={handleSaveAndSignIn}
                      disabled={signing || !!busy || !f.clientId.trim() || (!secretSaved && !f.clientSecret.trim())}>
                      <Saving on={signing} />{!signing && <LogIn />}
                      {signedIn ? "Re-authorize Google" : "Save & Connect Google Account"}
                    </Button>
                    {signedIn && (
                      <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
                        Sign out
                      </Button>
                    )}
                    <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Enable Calendar API <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>

                  {signedIn && (
                    <div className="space-y-2 border-t border-border pt-3">
                      <Label htmlFor="gm-cal" className="text-xs">Default hosting calendar</Label>
                      <div className="flex flex-wrap items-center gap-2">
                        <Select value={f.defaultCalendarId || "primary"} onValueChange={(v) => setF((s) => ({ ...s, defaultCalendarId: v }))}>
                          <SelectTrigger id="gm-cal" className="h-8 flex-1 min-w-[200px] text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="primary">Primary Calendar</SelectItem>
                            {calendars.map((c) => (
                              <SelectItem key={c.id} value={c.id}>{c.summary} {c.primary ? "(Primary)" : ""}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button type="button" size="sm" variant="outline" disabled={!!busy}
                          onClick={() => save({ config: { clientId: f.clientId.trim(), defaultCalendarId: f.defaultCalendarId } }, "Default calendar updated")}>
                          Save calendar
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </Panel>
            </div>

            {/* Right column: Instant Meet Generator + Upcoming Events */}
            <div className="min-w-0 space-y-4">
              <Panel
                id="gm-gen"
                title="Generate 1-click Google Meet"
                description="Creates a live Google Calendar event with Google Meet video conferencing attached."
                action={<Status tone={ready ? "success" : "muted"}>{ready ? "Live" : "Requires Google auth"}</Status>}
              >
                <form onSubmit={handleCreateMeet} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="gm-sandbox-title" className="text-xs">Meeting title</Label>
                    <Input id="gm-sandbox-title" value={meetTitle} onChange={(e) => setMeetTitle(e.target.value)} className="h-8 text-xs" required />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gm-sandbox-start" className="text-xs">Start date &amp; time</Label>
                      <Input id="gm-sandbox-start" type="datetime-local" value={meetStart} onChange={(e) => setMeetStart(e.target.value)} className="h-8 text-xs" required />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gm-sandbox-dur" className="text-xs">Duration</Label>
                      <Select value={meetDuration} onValueChange={setMeetDuration}>
                        <SelectTrigger id="gm-sandbox-dur" className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="15">15 minutes</SelectItem>
                          <SelectItem value="30">30 minutes</SelectItem>
                          <SelectItem value="45">45 minutes</SelectItem>
                          <SelectItem value="60">60 minutes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" size="sm" disabled={!ready || creatingMeet}>
                    {creatingMeet ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Video className="h-3.5 w-3.5 mr-1.5" />}
                    Generate Meet Link
                  </Button>
                </form>

                {createdMeet && (
                  <div className="rounded-md border border-success/40 bg-success/5 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">{createdMeet.summary}</span>
                      {createdMeet.htmlLink && (
                        <a href={createdMeet.htmlLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-2xs text-primary hover:underline">
                          <Calendar className="h-3 w-3" /> Open Event
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2 rounded border border-border bg-card pl-2.5 pr-1 h-8">
                      <code className="flex-1 truncate font-mono text-xs">{createdMeet.meetLink}</code>
                      <CopyButton value={createdMeet.meetLink} label="Copy Google Meet URL" />
                      <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-2xs">
                        <a href={createdMeet.meetLink} target="_blank" rel="noreferrer">Join</a>
                      </Button>
                    </div>
                  </div>
                )}
              </Panel>

              <Panel
                id="gm-upcoming"
                title="Upcoming scheduled meetings"
                description="Events on your default Google Calendar."
                action={signedIn && (
                  <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={loadWorkspaceData} aria-label="Refresh meetings">
                    <RefreshCw className={loadingEvents ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
                  </Button>
                )}
              >
                {!signedIn ? (
                  <Empty>Authorize Google on the left to list upcoming meetings.</Empty>
                ) : loadingEvents ? (
                  <Rows count={3} />
                ) : events.length === 0 ? (
                  <Empty>No upcoming calendar events found.</Empty>
                ) : (
                  <ul className="divide-y divide-border border-y border-border">
                    {events.map((ev) => (
                      <li key={ev.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">{ev.summary}</p>
                          <p className="text-2xs text-muted-foreground">{when(ev.start)}</p>
                        </div>
                        {ev.meetLink && (
                          <Button asChild size="sm" variant="outline" className="h-7 text-2xs shrink-0">
                            <a href={ev.meetLink} target="_blank" rel="noreferrer">
                              <Video className="h-3 w-3 mr-1" /> Join Meet
                            </a>
                          </Button>
                        )}
                      </li>
                    ))}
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
