"use client";

import { useEffect, useMemo, useState } from "react";
import { Unplug, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ConversionLog, MATCH_KEY_LABELS, StageMap } from "./conversion-log";
import { Confirm, DetailShell, LoadError, Panel, Rows, Saving, useIntegration } from "./shared";

const DEFAULT_EVENTS = { CONTACTED: "Contacted", QUALIFIED: "Qualified", SITE_VISIT_DONE: "Site Visit", BOOKED: "Converted" };

/** Mirrors Customer.LeadSource on the backend. */
export const LEAD_SOURCES = [
  ["META_LEAD_AD", "Meta lead form"],
  ["FACEBOOK_AD", "Facebook / Instagram ad"],
  ["WHATSAPP_CTWA", "Click-to-WhatsApp ad"],
  ["WEBSITE", "Website"],
  ["WEB_FORM", "Web form"],
  ["GOOGLE_AD", "Google ad"],
  ["GOOGLE", "Google (organic)"],
  ["LINKEDIN", "LinkedIn"],
  ["PORTAL_99ACRES", "99acres"],
  ["PORTAL_MAGICBRICKS", "MagicBricks"],
  ["PORTAL_HOUSING", "Housing.com"],
  ["INDIAMART", "IndiaMART"],
  ["JUSTDIAL", "Justdial"],
  ["WHATSAPP_CAMPAIGN", "WhatsApp campaign"],
  ["CALL_CAMPAIGN", "Call campaign"],
  ["REFERRAL", "Referral"],
  ["WALK_IN", "Walk-in"],
  ["MANUAL", "Added by hand"],
  ["IMPORT", "Import"],
  ["OTHER", "Other"],
];

const SCOPES = [
  ["PLATFORM", "Only leads from Meta ads", "Leads with a Meta lead ID (lead forms) or a Meta click ID. Recommended: Meta optimises on the people its ads brought in."],
  ["SOURCES", "Leads from chosen sources", "Pick the sources below. Matched by Meta lead ID when present, otherwise by hashed email and phone."],
  ["ALL", "Every lead", "Any lead with an email or phone, matched by hashed contact details."],
];

/** What each key is, and whether Meta needs it to find the person. */
const MATCH_KEYS = [
  ["lead_id", "Strongest match for Meta lead-form leads. Sent as is."],
  ["em", "Hashed (SHA-256) before it leaves the CRM."],
  ["ph", "Digits with country code, hashed."],
  ["fn", "Hashed."],
  ["ln", "Hashed."],
  ["ct", "Lead's city, hashed."],
  ["country", "The country below, hashed. Improves phone matching."],
  ["external_id", "This CRM's lead ID, hashed. Lets Meta join repeat events of one lead."],
  ["fbc", "From the ad click on your website. Sent as is."],
  ["fbp", "From the Meta pixel cookie. Sent as is."],
];
const ALL_KEYS = MATCH_KEYS.map(([k]) => k);

const clean = (f) => ({
  ...f,
  pixelId: f.pixelId.trim(),
  currency: f.currency.trim().toUpperCase(),
  country: f.country.trim().toUpperCase(),
  leadEventSource: f.leadEventSource.trim(),
  // The older switch follows the new setting so nothing that still reads it disagrees.
  allLeads: f.leadScope === "ALL",
});

export function MetaCapiDetail() {
  const { state, data, busy, load, save, test, remove } = useIntegration("meta_capi");
  const [f, setF] = useState(null);

  useEffect(() => {
    if (!data) return;
    const c = data.config || {};
    setF({
      pixelId: c.pixelId || "", capiToken: "", testEventCode: c.testEventCode || "", currency: c.currency || "INR",
      stageEvents: c.stageEvents || DEFAULT_EVENTS,
      leadScope: c.leadScope || (c.allLeads ? "ALL" : "PLATFORM"),
      leadSources: Array.isArray(c.leadSources) ? c.leadSources : ["META_LEAD_AD", "FACEBOOK_AD"],
      matchKeys: Array.isArray(c.matchKeys) ? c.matchKeys : ALL_KEYS,
      sendValue: c.sendValue !== false,
      leadEventSource: c.leadEventSource || "",
      country: c.country || "IN",
    });
  }, [data]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));
  const toggleIn = (k, value) => (on) => setF((s) => ({ ...s, [k]: on ? [...new Set([...s[k], value])] : s[k].filter((v) => v !== value) }));
  const tokenSaved = !!data?.secretHints?.capiToken;

  // Same rules the server enforces, shown before saving.
  const problem = useMemo(() => {
    if (!f) return null;
    if (f.leadScope === "SOURCES" && f.leadSources.length === 0) return "Pick at least one lead source.";
    if (!["lead_id", "em", "ph", "external_id"].some((k) => f.matchKeys.includes(k))) return "Send at least one of Meta lead ID, email, phone or CRM lead ID, or Meta cannot match any lead.";
    if (f.country && !/^[A-Za-z]{2}$/.test(f.country.trim())) return "Country must be a 2-letter code such as IN.";
    return null;
  }, [f]);

  const submit = (e) => {
    e.preventDefault();
    if (problem) return;
    save({ config: clean(f) });
  };
  // Switching on saves what is on screen, so nobody turns on settings they did not mean.
  const toggle = (on) => save({ enabled: on, config: on ? clean(f) : {} }, on ? "Reporting is on" : "Reporting is paused");

  const SaveBar = (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {problem && <p role="alert" className="text-xs text-destructive">{problem}</p>}
      <Button type="submit" size="sm" disabled={!!busy || !!problem}><Saving on={busy === "save"} /> Save</Button>
    </div>
  );

  return (
    <DetailShell integrationKey="meta_capi" title="Meta Conversions API" status={data?.status}
      description="Tells Meta which leads moved forward, so campaigns find more people like them."
      testMessage={data?.lastTestMessage} testedAt={data?.lastTestedAt} testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && f && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggle} disabled={!!busy || (!data.enabled && !!problem)} /> Report conversions
          </label>
          <Button variant="outline" size="sm" onClick={test} disabled={!!busy || !tokenSaved}
            title={!tokenSaved ? "Save the access token first" : undefined}><Saving on={busy === "test"} />{busy !== "test" && <Zap />} Send test event</Button>
          {data.configured && (
            <Confirm trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title="Disconnect Meta Conversions API?" action="Disconnect" onConfirm={remove}
              description="The dataset, access token and stage rules are deleted and reporting stops. The conversion log is kept." />
          )}
        </>
      )}>
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load this integration." onRetry={load} />}
      {state === "ready" && f && (
        <form onSubmit={submit} className="grid gap-4 lg:grid-cols-2 items-start">
          <Panel id="ds" title="Dataset" description="Events Manager → your dataset → Settings.">
            <div className="grid gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mc-pixel" className="text-xs">Dataset (Pixel) ID</Label>
                <Input id="mc-pixel" inputMode="numeric" value={f.pixelId} onChange={set("pixelId")} placeholder="123456789012345" className="h-8 text-xs font-mono" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mc-token" className="text-xs">Access token</Label>
                <Input id="mc-token" type="password" autoComplete="new-password" value={f.capiToken} onChange={set("capiToken")} className="h-8 text-xs font-mono"
                  placeholder={tokenSaved ? `Saved (${data.secretHints.capiToken}). Leave blank to keep it` : "Conversions API → Generate access token"} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="mc-test" className="text-xs">Test event code</Label>
                  <Input id="mc-test" value={f.testEventCode} onChange={set("testEventCode")} placeholder="TEST12345" className="h-8 text-xs font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mc-cur" className="text-xs">Currency of lead value</Label>
                  <Input id="mc-cur" maxLength={3} value={f.currency} onChange={set("currency")} className="h-8 text-xs font-mono uppercase" />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">The test code is only used by “Send test event”. Real conversions are never marked as tests.</p>
            </div>
          </Panel>

          <Panel id="st" title="Stages to report" description="Use the same event names in Events Manager when you set up your CRM funnel. Leave a stage blank to skip it.">
            <StageMap value={f.stageEvents} onChange={set("stageEvents")} columnLabel="Event name sent" placeholder="Not reported"
              hint="Each lead reports each event once. Leads that refused consent are never sent." />
          </Panel>

          <Panel id="wl" title="Which leads to report" description="Decides which leads are sent automatically when they reach a mapped stage. A lead can still be sent by hand from its own page.">
            <fieldset className="space-y-2">
              <legend className="sr-only">Lead scope</legend>
              {SCOPES.map(([value, label, help]) => (
                <label key={value} className={cn("flex items-start gap-3 rounded-md border p-3 cursor-pointer transition-colors",
                  "focus-within:ring-2 focus-within:ring-ring",
                  f.leadScope === value ? "border-primary bg-accent" : "border-border hover:bg-muted/40")}>
                  <input type="radio" name="mc-scope" value={value} checked={f.leadScope === value} onChange={() => set("leadScope")(value)}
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
                <legend className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Sources reported</legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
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

          <Panel id="ws" title="What to send" description="The details Meta uses to find the person. More keys, better match rate. Switch off anything your privacy policy does not cover.">
            <fieldset className="space-y-2">
              <legend className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Match keys</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                {MATCH_KEYS.map(([key, help]) => (
                  <label key={key} className="flex items-start gap-2 text-sm text-foreground">
                    <Checkbox className="mt-0.5" checked={f.matchKeys.includes(key)} onCheckedChange={(on) => toggleIn("matchKeys", key)(!!on)} />
                    <span className="min-w-0">{MATCH_KEY_LABELS[key]}<span className="block text-xs text-muted-foreground">{help}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="mc-country" className="text-xs">Country</Label>
                <Input id="mc-country" maxLength={2} value={f.country} onChange={set("country")} placeholder="IN" className="h-8 text-xs font-mono uppercase" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mc-src" className="text-xs">CRM name sent to Meta</Label>
                <Input id="mc-src" maxLength={100} value={f.leadEventSource} onChange={set("leadEventSource")} placeholder="SmoothSales CRM" className="h-8 text-xs" />
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm text-foreground">
              <Switch checked={f.sendValue} onCheckedChange={set("sendValue")} className="mt-0.5" />
              <span>Send lead value<span className="block text-xs text-muted-foreground">The lead&apos;s total value in {f.currency || "INR"}, when it has one. Lets Meta optimise for higher-value leads.</span></span>
            </label>
            {SaveBar}
          </Panel>
        </form>
      )}
      <ConversionLog destination="META" platform="Meta" />
    </DetailShell>
  );
}
