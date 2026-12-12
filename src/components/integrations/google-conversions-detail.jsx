"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, LogIn, Unplug, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { googleOAuthApi } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { ConversionLog, StageMap } from "./conversion-log";
import { LEAD_SOURCES } from "./meta-capi-detail";
import { Confirm, CopyField, DetailShell, LoadError, Panel, Rows, Saving, Status, useIntegration } from "./shared";

const PATH = "/integrations/google_oci";

const SCOPES = [
  ["PLATFORM", "Only leads from Google ads", "Leads from Google lead forms or with a Google click ID (GCLID, GBRAID, WBRAID). Recommended."],
  ["SOURCES", "Leads from chosen sources", "Pick the sources below. Matched by click ID when present, otherwise by hashed email and phone."],
  ["ALL", "Every lead", "Any lead with an email or phone (enhanced conversions for leads)."],
];

const MATCH_KEYS = [
  ["gclid", "Google click ID", "GCLID, or GBRAID / WBRAID on iOS. Captured from the ad click or the lead form. Sent as is."],
  ["emailAddress", "Email", "Lower-cased (Gmail dots removed), then hashed with SHA-256."],
  ["phoneNumber", "Phone", "E.164 with country code (+91 added to 10-digit numbers), then hashed."],
];
const ALL_KEYS = MATCH_KEYS.map(([k]) => k);

const digits = (v) => String(v || "").replace(/\D/g, "");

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

export function GoogleConversionsDetail() {
  const router = useRouter();
  const { state, data, busy, load, save, test, remove } = useIntegration("google_oci");
  const [f, setF] = useState(null);
  const [signing, setSigning] = useState(false);
  const [redirectUri, setRedirectUri] = useState("");
  const handled = useRef(false);

  useEffect(() => { setRedirectUri(window.location.origin + PATH); }, []);

  useEffect(() => {
    if (!data) return;
    const c = data.config || {};
    setF({
      customerId: c.customerId || "", loginCustomerId: c.loginCustomerId || "", clientId: c.clientId || "", clientSecret: "",
      currency: c.currency || "INR", adConsentCollected: !!c.adConsentCollected, stageActions: c.stageActions || {},
      leadScope: c.leadScope || (c.allLeads ? "ALL" : "PLATFORM"),
      leadSources: Array.isArray(c.leadSources) ? c.leadSources : ["GOOGLE_AD"],
      matchKeys: Array.isArray(c.matchKeys) ? c.matchKeys.filter((k) => ALL_KEYS.includes(k)) : ALL_KEYS,
      sendValue: c.sendValue !== false,
    });
  }, [data]);

  // Back from Google's consent screen.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (handled.current || (!q.get("code") && !q.get("error"))) return;
    handled.current = true;
    router.replace(PATH);
    if (q.get("error")) {
      toast.error(q.get("error") === "access_denied" ? "Google sign-in was cancelled" : "Google sign-in failed");
      return;
    }
    setSigning(true);
    googleOAuthApi.complete(q.get("code"), q.get("state"))
      .then(() => { toast.success("Google connected"); return load(); })
      .catch((e) => toast.error(e?.message || "Google sign-in failed"))
      .finally(() => setSigning(false));
  }, [load, router]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const toggleIn = (k, value) => (on) => setF((s) => ({ ...s, [k]: on ? [...new Set([...s[k], value])] : s[k].filter((v) => v !== value) }));
  const config = () => ({
    ...f, clientId: f.clientId.trim(), currency: f.currency.trim().toUpperCase(),
    customerId: f.customerId.trim(), loginCustomerId: f.loginCustomerId.trim(),
    // Older readers still look at allLeads.
    allLeads: f.leadScope === "ALL",
  });
  const signedIn = !!data?.secretHints?.refreshToken;
  const secretSaved = !!data?.secretHints?.clientSecret;
  const mapped = f ? Object.values(f.stageActions).filter((v) => String(v || "").trim()).length : 0;

  // Same rules the server enforces, shown before saving.
  const problem = useMemo(() => {
    if (!f) return null;
    if (f.customerId && digits(f.customerId).length !== 10) return "Customer ID must have 10 digits.";
    if (f.loginCustomerId && digits(f.loginCustomerId).length !== 10) return "Manager account ID must have 10 digits.";
    if (Object.entries(f.stageActions).some(([, v]) => v && !/^\d{4,20}$/.test(String(v).trim()))) return "Conversion action IDs are numbers only.";
    if (f.leadScope === "SOURCES" && f.leadSources.length === 0) return "Pick at least one lead source.";
    if (f.matchKeys.length === 0) return "Send at least one of click ID, email or phone, or Google cannot match any lead.";
    if (f.currency && !/^[A-Za-z]{3}$/.test(f.currency.trim())) return "Currency must be a 3-letter code such as INR.";
    return null;
  }, [f]);

  const signIn = async () => {
    setSigning(true);
    try {
      if (!(await save({ config: config() }, "Settings saved"))) { setSigning(false); return; }
      const { url } = await googleOAuthApi.start(redirectUri);
      window.location.href = url;
    } catch (e) {
      toast.error(e?.message || "Could not start Google sign-in");
      setSigning(false);
    }
  };
  const signOut = async () => {
    try {
      await googleOAuthApi.disconnect();
      toast.success("Signed out of Google");
      load();
    } catch (e) {
      toast.error(e?.message || "Could not sign out");
    }
  };
  const toggle = (on) => save({ enabled: on, config: on ? config() : {} }, on ? "Uploads are on" : "Uploads are paused");
  const ready = signedIn && digits(f?.customerId).length === 10 && mapped > 0;

  return (
    <DetailShell integrationKey="google_oci" title="Google Ads Conversions" status={data?.status}
      description="Uploads leads that reach a stage to Google Ads through the Data Manager API, so Smart Bidding learns which clicks become customers."
      testMessage={data?.lastTestMessage} testedAt={data?.lastTestedAt} testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && f && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggle} disabled={!!busy || (!data.enabled && (!ready || !!problem))}
              aria-describedby={!ready && !data.enabled ? "go-not-ready" : undefined} /> Upload conversions
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || !signedIn} title={!signedIn ? "Sign in with Google first" : undefined}>
            <Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection
          </Button>
          {data.configured && (
            <Confirm trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Google conversions?" action="Disconnect" onConfirm={remove}
              description="The Google sign-in, account and stage rules are deleted and uploads stop. The conversion log is kept." />
          )}
        </>
      )}>
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load this integration." onRetry={load} />}
      {state === "ready" && f && (
        <>
          <section aria-labelledby="go-setup-h" className="rounded-lg border border-border bg-card p-4">
            <h2 id="go-setup-h" className="sr-only">Setup progress</h2>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Step n={1} done={signedIn} title="Sign in with Google" hint="OAuth client with the Data Manager API enabled." />
              <Step n={2} done={digits(data.config?.customerId).length === 10} title="Add the Google Ads account" hint="The account that owns the conversion actions." />
              <Step n={3} done={Object.values(data.config?.stageActions || {}).some(Boolean)} title="Map stages to actions" hint="Import-type conversion actions, one per stage." />
              <Step n={4} done={!!data.enabled} title="Switch uploads on" hint="Then use Check connection to validate every action." />
            </ol>
            {!ready && !data.enabled && <p id="go-not-ready" className="mt-3 text-xs text-muted-foreground">Uploads can be switched on after steps 1 to 3 are saved.</p>}
          </section>

          <form onSubmit={(e) => { e.preventDefault(); if (!problem) save({ config: config() }); }} className="grid items-start gap-4 lg:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <Panel id="gc" title="Google sign-in"
                description="In Google Cloud create an OAuth client of type Web application, enable the Data Manager API, and add the redirect URI below. Sign in with a user who has Standard or Admin access to the Google Ads account."
                action={<Status tone={signedIn ? "success" : "muted"}>{signedIn ? "Signed in" : "Not signed in"}</Status>}>
                <div className="grid gap-3">
                  <CopyField label="Authorised redirect URI" value={redirectUri} />
                  <div className="space-y-1.5">
                    <Label htmlFor="go-id" className="text-xs">OAuth client ID</Label>
                    <Input id="go-id" autoComplete="off" value={f.clientId} onChange={set("clientId")} placeholder="…apps.googleusercontent.com" className="h-8 font-mono text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="go-secret" className="text-xs">OAuth client secret</Label>
                    <Input id="go-secret" type="password" autoComplete="new-password" value={f.clientSecret} onChange={set("clientSecret")} className="h-8 font-mono text-xs"
                      placeholder={secretSaved ? `Saved (${data.secretHints.clientSecret}). Leave blank to keep it` : "Paste the client secret"} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" size="sm" onClick={signIn} disabled={signing || !!busy || !!problem || !f.clientId.trim() || (!secretSaved && !f.clientSecret)}>
                      <Saving on={signing} />{!signing && <LogIn />} {signedIn ? "Sign in again" : "Save & sign in with Google"}
                    </Button>
                    {signedIn && <Button type="button" variant="outline" size="sm" onClick={signOut}>Sign out</Button>}
                    <a href="https://console.cloud.google.com/apis/library/datamanager.googleapis.com" target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      Enable Data Manager API <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </div>
                  <p className="text-xs text-muted-foreground">While the Google Cloud app is in “Testing”, Google expires the sign-in after 7 days. Publish the app to keep it.</p>
                </div>
              </Panel>

              <Panel id="ga" title="Google Ads account" description="Google Ads → the account switcher shows the 10-digit customer ID.">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="go-cust" className="text-xs">Customer ID</Label>
                    <Input id="go-cust" inputMode="numeric" value={f.customerId} onChange={set("customerId")} placeholder="123-456-7890" className="h-8 font-mono text-xs" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="go-login" className="text-xs">Manager account ID (optional)</Label>
                    <Input id="go-login" inputMode="numeric" value={f.loginCustomerId} onChange={set("loginCustomerId")} placeholder="Only for MCC access" className="h-8 font-mono text-xs" />
                  </div>
                </div>
              </Panel>

              <Panel id="gw" title="What to send" description="The identifiers Google matches a lead on. More of them, better match rate. Switch off anything your privacy policy does not cover.">
                <fieldset className="space-y-2.5">
                  <legend className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Match keys</legend>
                  {MATCH_KEYS.map(([key, label, help]) => (
                    <label key={key} className="flex items-start gap-2 text-sm text-foreground">
                      <Checkbox className="mt-0.5" checked={f.matchKeys.includes(key)} onCheckedChange={(on) => toggleIn("matchKeys", key)(!!on)} />
                      <span className="min-w-0">{label}<span className="block text-xs text-muted-foreground">{help}</span></span>
                    </label>
                  ))}
                </fieldset>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="go-cur" className="text-xs">Currency of lead value</Label>
                    <Input id="go-cur" maxLength={3} value={f.currency} onChange={set("currency")} className="h-8 font-mono text-xs uppercase" />
                  </div>
                </div>
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <Switch checked={f.sendValue} onCheckedChange={set("sendValue")} className="mt-0.5" />
                  <span>Send lead value<span className="block text-xs text-muted-foreground">The lead&apos;s total value in {f.currency || "INR"}, when it has one. Lets value-based bidding favour bigger deals.</span></span>
                </label>
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <Switch checked={f.adConsentCollected} onCheckedChange={set("adConsentCollected")} className="mt-0.5" />
                  <span>My forms collect ad consent<span className="block text-xs text-muted-foreground">Sends “consent granted” with each upload. Turn on only if your forms really ask for it. Leads that refused are never sent.</span></span>
                </label>
              </Panel>
            </div>

            <div className="min-w-0 space-y-4">
              <Panel id="gs" title="Stages to upload"
                description="Create one conversion action per stage in Google Ads: Goals → Conversions → New → Import → CRMs, files or other data sources → Track conversions from clicks. Open the action and copy the number after ctId= in the address bar.">
                <StageMap value={f.stageActions} onChange={set("stageActions")} columnLabel="Conversion action ID" placeholder="Not uploaded" inputMode="numeric"
                  hint="Each lead uploads each action once. Google can take up to a day to show an upload in reports." />
              </Panel>

              <Panel id="gl" title="Which leads to upload" description="Decides which leads are uploaded automatically when they reach a mapped stage. A lead can still be sent by hand from its own page.">
                <fieldset className="space-y-2">
                  <legend className="sr-only">Lead scope</legend>
                  {SCOPES.map(([value, label, help]) => (
                    <label key={value} className={cn("flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring",
                      f.leadScope === value ? "border-primary bg-accent" : "border-border hover:bg-muted/40")}>
                      <input type="radio" name="go-scope" value={value} checked={f.leadScope === value} onChange={() => set("leadScope")(value)}
                        className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">{label}</span>
                        <span className="block text-xs text-muted-foreground">{help}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {f.leadScope === "SOURCES" && (
                  <fieldset className="space-y-2">
                    <legend className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Sources uploaded</legend>
                    <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                      {LEAD_SOURCES.map(([value, label]) => (
                        <label key={value} className="flex items-center gap-2 text-sm text-foreground">
                          <Checkbox checked={f.leadSources.includes(value)} onCheckedChange={(on) => toggleIn("leadSources", value)(!!on)} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              </Panel>

              <div className="flex flex-wrap items-center justify-end gap-3">
                {problem && <p role="alert" className="text-xs text-destructive">{problem}</p>}
                <Button type="submit" size="sm" disabled={!!busy || !!problem}><Saving on={busy === "save"} /> Save settings</Button>
              </div>
            </div>
          </form>
        </>
      )}
      <ConversionLog destination="GOOGLE" platform="Google Ads" />
    </DetailShell>
  );
}
