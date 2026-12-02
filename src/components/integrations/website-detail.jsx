"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Globe, KeyRound, Loader2, Plus, RefreshCw, ScanSearch, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { rotateWebhookKey, websiteCaptureApi } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { getIntegrationLogo } from "./brand-logos";
import { DeliveryLog } from "./delivery-log";
import { CodeBlock, Confirm, CopyField, DetailShell, LoadError, Panel, Rows, Saving, Status, ago, useIntegration } from "./shared";
import { FORM_STATUS, FormMappingSheet, pathOf } from "./website-form-mapping";

const PLATFORM_OF_KEY = { wordpress: "WORDPRESS", wix: "WIX", shopify: "SHOPIFY", website: null };
const PLATFORM_KEY = { WORDPRESS: "wordpress", WIX: "wix", SHOPIFY: "shopify", CUSTOM: "website" };
const PLATFORM_NAME = { WORDPRESS: "WordPress", WIX: "Wix", SHOPIFY: "Shopify", CUSTOM: "Other website" };

const COPY = {
  website: { title: "Website", description: "Capture the forms on any website with one script: contact, enquiry, quote and landing page forms." },
  wordpress: { title: "WordPress", description: "Capture Contact Form 7, WPForms, Elementor, Gravity Forms and any other WordPress form with one script." },
  wix: { title: "Wix", description: "Capture the forms on your Wix site with one script added in Custom Code." },
  shopify: { title: "Shopify", description: "Capture your Shopify contact and enquiry forms with one script in your theme." },
};

/** Where to paste the script on each platform. These are real steps, so they are numbered. */
const INSTALL = {
  WORDPRESS: {
    steps: [
      <>In WordPress admin open <b>Plugins → Add New</b>, then install and activate <b>WPCode</b> (Insert Headers and Footers).</>,
      <>Open <b>Code Snippets → Header &amp; Footer</b>, paste the script in <b>Header</b> and click <b>Save changes</b>.</>,
      <>If you use a cache plugin (WP Rocket, LiteSpeed, W3 Total Cache), clear its cache.</>,
    ],
    note: "No plugin? Paste it just before </head> in your theme’s header.php (Appearance → Theme File Editor). A theme update can remove it.",
  },
  WIX: {
    steps: [
      <>In your Wix dashboard open <b>Settings</b>, scroll to <b>Advanced</b> and open <b>Custom code</b>.</>,
      <>Click <b>Add Custom Code</b> and paste the script.</>,
      <>Name it SmoothSales, choose <b>All pages</b> and <b>Load code once</b>, place it in <b>Head</b>, then click <b>Apply</b>.</>,
    ],
    note: "Custom code needs a Wix premium plan with a connected domain. Forms inside an embedded iframe (for example a third-party form widget) cannot be read.",
  },
  SHOPIFY: {
    steps: [
      <>In Shopify admin open <b>Online Store → Themes</b>.</>,
      <>Next to your live theme click <b>⋯ → Edit code</b> and open <b>layout/theme.liquid</b>.</>,
      <>Paste the script on the line just before <code className="font-mono">&lt;/head&gt;</code> and click <b>Save</b>.</>,
    ],
    note: "Add your .myshopify.com address under “Also accept from” if visitors can reach the store there. Cart, checkout, search and login forms are never captured.",
  },
  CUSTOM: {
    steps: [
      <>Paste the script inside <code className="font-mono">&lt;head&gt;</code> on every page, usually in your site’s main layout or template.</>,
      <>Publish or deploy the change.</>,
    ],
    note: "Works with plain HTML, React, Next.js, Webflow, Framer and landing page builders. Forms that send with JavaScript are captured too.",
  },
};

// ── Add a website ────────────────────────────────────────────────────────────

function AddSite({ fixedPlatform, onCreated, onCancel }) {
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [platform, setPlatform] = useState(fixedPlatform || "WORDPRESS");
  const [extra, setExtra] = useState("");
  const [showExtra, setShowExtra] = useState(fixedPlatform === "SHOPIFY");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const site = await websiteCaptureApi.createSite({ name: name.trim(), domain: domain.trim(), platform, extraDomains: extra });
      toast.success("Website added. Now add the script to it.");
      onCreated(site);
    } catch (err) {
      setError(err?.message || "Could not add the website");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="ws-domain" className="text-xs">Website address</Label>
        <Input id="ws-domain" required autoFocus value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" inputMode="url" autoComplete="url" className="h-9 font-mono text-sm" aria-describedby={error ? "ws-add-err" : undefined} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ws-name" className="text-xs">Name in the CRM (optional)</Label>
        <Input id="ws-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Main website" maxLength={150} className="h-9 text-sm" />
      </div>
      {!fixedPlatform && (
        <div className="space-y-1.5">
          <Label htmlFor="ws-platform" className="text-xs">Built with</Label>
          <Select value={platform} onValueChange={setPlatform}>
            <SelectTrigger id="ws-platform" className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(PLATFORM_NAME).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {showExtra ? (
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ws-extra" className="text-xs">Also accept from (optional)</Label>
          <Input id="ws-extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={platform === "SHOPIFY" ? "mystore.myshopify.com" : "landing.example.in, example.net"} className="h-9 font-mono text-sm" />
          <p className="text-xs text-muted-foreground">Other addresses where the same site opens. Subdomains of the main address are already accepted.</p>
        </div>
      ) : (
        <div className="flex items-end sm:col-span-1">
          <button type="button" onClick={() => setShowExtra(true)} className="rounded text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            + The site also opens on another address
          </button>
        </div>
      )}
      {error && <p id="ws-add-err" role="alert" className="text-xs text-destructive sm:col-span-2">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <Button type="submit" size="sm" disabled={saving || !domain.trim()}><Saving on={saving} />{!saving && <Plus />} Add website and get the script</Button>
        {onCancel && <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}

// ── Install ───────────────────────────────────────────────────────────────────

function InstallPanel({ site, onChecked }) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const guide = INSTALL[site.platform] || INSTALL.CUSTOM;

  const check = async () => {
    setChecking(true);
    try {
      const r = await websiteCaptureApi.checkSite(site.id);
      setResult(r);
      if (r.found) toast.success(r.message);
      await onChecked();
    } catch (e) {
      toast.error(e?.message || "Could not check the website");
    } finally {
      setChecking(false);
    }
  };

  return (
    <Panel id="install" title={site.installed ? "Script" : "Add the script to your website"}
      description={site.installed ? "Keep this script on every page. Removing it stops form capture." : `Paste this one line in the <head> of ${site.domain}. It loads in the background and does not slow the page.`}
      action={<Button variant="outline" size="sm" onClick={check} disabled={checking}>{checking ? <Loader2 className="animate-spin" /> : <ScanSearch />} Check installation</Button>}>
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-3 py-2",
        site.installed ? "border-success/40 bg-success/5" : "border-warning/40 bg-warning/5")} role="status" aria-live="polite">
        {site.installed ? (
          <>
            <Status tone="success">Script is running</Status>
            <span className="min-w-0 truncate text-xs text-muted-foreground">Last seen {ago(site.lastSeenAt)} on <span className="font-mono">{pathOf(site.lastSeenUrl) || site.domain}</span></span>
          </>
        ) : (
          <>
            <Status tone="warning">Waiting for the script</Status>
            <span className="text-xs text-muted-foreground">After adding it, open {site.domain} once. This updates by itself.</span>
          </>
        )}
      </div>
      {result && !result.found && !site.installed && <p className="text-xs text-muted-foreground">{result.message}</p>}

      <CodeBlock code={site.snippet} label="script tag" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">{site.platform === "CUSTOM" ? "Where to paste it" : `Add it in ${PLATFORM_NAME[site.platform]}`}</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-foreground marker:text-muted-foreground">
            {guide.steps.map((s, i) => <li key={i}>{s}</li>)}
            <li>Open your website, fill in any form and submit it. It appears under <b>Forms on this website</b> within a few seconds.</li>
          </ol>
        </div>
        <p className="self-start rounded-md bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{guide.note}</p>
      </div>
    </Panel>
  );
}

// ── Forms ─────────────────────────────────────────────────────────────────────

function FormsPanel({ site, forms, state, onReload, onOpen }) {
  const order = { DETECTED: 0, ACTIVE: 1, PAUSED: 2, IGNORED: 3 };
  const sorted = [...forms].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  const needs = forms.filter((f) => f.status === "DETECTED").length;

  return (
    <Panel id="forms" title="Forms on this website"
      description="Every form a visitor submits is detected here on its own. Map its fields and turn it on to start creating leads from it."
      action={<Button variant="ghost" size="sm" onClick={onReload}><RefreshCw /> Refresh</Button>}>
      {needs > 0 && <p className="text-sm text-foreground"><Status tone="warning">{needs} new {needs === 1 ? "form needs" : "forms need"} mapping</Status></p>}
      {state === "loading" && <Rows count={3} />}
      {state === "error" && <LoadError message="Could not load the forms." onRetry={onReload} />}
      {state === "ready" && forms.length === 0 && (
        <div className="rounded-md border border-dashed border-border p-6 text-center">
          <p className="text-sm text-foreground">No form submitted yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            {site.installed ? `Open ${site.domain}, fill in a form with test details and submit it. It shows up here within a few seconds.` : "Add the script first. Then submit any form on your website once."}
          </p>
        </div>
      )}
      {state === "ready" && forms.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {sorted.map((f) => {
            const [tone, label] = FORM_STATUS[f.status] || ["muted", f.status];
            return (
              <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_7rem_8.5rem_auto]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{f.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">{pathOf(f.lastPageUrl || f.firstPageUrl) || "/"}</span> · {f.fields.length} fields · last {ago(f.lastSubmissionAt) || "never"}
                  </p>
                </div>
                <p className="tabular hidden text-xs text-muted-foreground sm:block">
                  <span className="text-foreground">{f.leadCount}</span> leads<br />{f.submissionCount} submitted
                </p>
                <div className="hidden sm:block">
                  <Status tone={tone}>{label}</Status>
                  {f.waitingCount > 0 && <p className="tabular text-2xs text-muted-foreground">{f.waitingCount} waiting</p>}
                </div>
                <Button size="sm" variant={f.status === "DETECTED" ? "default" : "outline"} onClick={() => onOpen(f.id)} className="h-8 text-xs">
                  {f.status === "DETECTED" ? "Map fields" : "Edit"}
                </Button>
                <div className="col-span-2 sm:hidden"><Status tone={tone}>{label}</Status>{f.waitingCount > 0 && <span className="ml-2 text-2xs text-muted-foreground">{f.waitingCount} waiting</span>}</div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

// ── Site settings ─────────────────────────────────────────────────────────────

function SiteSettings({ site, onSaved, onRemoved }) {
  const [f, setF] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setF({ name: site.name, domain: site.domain, extra: site.extraDomains.join(", ") }); }, [site]);
  if (!f) return null;

  const dirty = f.name !== site.name || f.domain !== site.domain || f.extra !== site.extraDomains.join(", ");
  const save = async (patch, message = "Website saved") => {
    setSaving(true);
    try {
      onSaved(await websiteCaptureApi.updateSite(site.id, patch));
      toast.success(message);
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel id="site" title="Website settings"
      action={(
        <label className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Switch checked={site.enabled} disabled={saving} onCheckedChange={(on) => save({ enabled: on }, on ? "Form capture is on" : "Form capture is paused for this website")} />
          Capture forms
        </label>
      )}>
      <form className="grid gap-3 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save({ name: f.name, domain: f.domain, extraDomains: f.extra }); }}>
        <div className="space-y-1.5">
          <Label htmlFor="ss-name" className="text-xs">Name</Label>
          <Input id="ss-name" value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} className="h-8 text-sm" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ss-domain" className="text-xs">Address</Label>
          <Input id="ss-domain" value={f.domain} onChange={(e) => setF((s) => ({ ...s, domain: e.target.value }))} className="h-8 font-mono text-sm" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ss-extra" className="text-xs">Also accept from</Label>
          <Textarea id="ss-extra" rows={1} value={f.extra} onChange={(e) => setF((s) => ({ ...s, extra: e.target.value }))} placeholder="none" className="min-h-8 py-1.5 font-mono text-sm" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-3">
          <p className="text-xs text-muted-foreground">Submissions are accepted only from these addresses and their subdomains.</p>
          <div className="flex items-center gap-2">
            <Confirm trigger={<Button type="button" variant="ghost" size="sm" className="text-muted-foreground"><Trash2 /> Remove website</Button>}
              title={`Remove ${site.name}?`} action="Remove" onConfirm={async () => { await websiteCaptureApi.deleteSite(site.id); toast.success("Website removed"); onRemoved(); }}
              description="The script stops working, and the detected forms, their mapping and kept submissions are deleted. Leads already created stay in the CRM." />
            <Button type="submit" size="sm" disabled={!dirty || saving}><Saving on={saving} /> Save</Button>
          </div>
        </div>
      </form>
    </Panel>
  );
}

// ── Server-side webhook (kept for existing setups and backends) ───────────────

function WebhookSection({ integrationKey }) {
  const { state, data, load } = useIntegration(integrationKey);
  const [fresh, setFresh] = useState(null);
  const [creating, setCreating] = useState(false);
  const hasUrl = !!data?.webhookKeyHint;
  const url = fresh || "PASTE_YOUR_WEBHOOK_URL";

  const create = async () => {
    setCreating(true);
    try {
      const r = await rotateWebhookKey(integrationKey);
      setFresh(r.webhookUrl);
      toast.success("Webhook URL created. Copy it now.");
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not create the URL");
    } finally {
      setCreating(false);
    }
  };

  return (
    <Accordion type="single" collapsible className="rounded-lg border border-border bg-card">
      <AccordionItem value="hook" className="border-0">
        <AccordionTrigger className="px-4 py-3 text-sm font-semibold hover:no-underline">Send leads from a server instead (webhook)</AccordionTrigger>
        <AccordionContent className="space-y-3 px-4 pb-4">
          <p className="max-w-prose text-xs text-muted-foreground">For backends, Zapier-style tools or form plugins that POST JSON or form data. Most websites only need the script above.</p>
          {state === "loading" && <Rows count={2} />}
          {state === "error" && <LoadError message="Could not load the webhook." onRetry={load} />}
          {state === "ready" && (
            <>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1"><CopyField label={fresh ? "Copy it now, it is shown once" : "Webhook URL"} value={fresh || data.webhookUrlMasked} canCopy={!!fresh} placeholder="No URL yet" /></div>
                {hasUrl ? (
                  <Confirm trigger={<Button variant="outline" size="sm" disabled={creating}><KeyRound /> Replace URL</Button>}
                    title="Replace the webhook URL?" action="Replace" onConfirm={create}
                    description="Anything posting to the current URL stops creating leads until you update it." />
                ) : (
                  <Button size="sm" variant="outline" onClick={create} disabled={creating}><Saving on={creating} />{!creating && <KeyRound />} Create URL</Button>
                )}
              </div>
              <CodeBlock label="API example" code={`curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Asha Verma","phone":"9876543210","email":"asha@example.com","message":"Call me","utm_source":"newsletter"}'`} />
              {hasUrl && <DeliveryLog source={integrationKey.toUpperCase()} title="Webhook deliveries" description="The last 100 posts to this URL, including rejected ones." emptyText="Nothing posted to the webhook yet." />}
            </>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function WebsiteDetail({ integrationKey = "website" }) {
  const key = PLATFORM_OF_KEY[integrationKey] !== undefined ? integrationKey : "website";
  const platform = PLATFORM_OF_KEY[key];
  const copy = COPY[key];

  const [state, setState] = useState("loading");
  const [sites, setSites] = useState([]);
  const [siteId, setSiteId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [forms, setForms] = useState([]);
  const [formsState, setFormsState] = useState("loading");
  const [openForm, setOpenForm] = useState(null);

  const loadSites = useCallback(async () => {
    try {
      const list = await websiteCaptureApi.listSites(platform || undefined);
      setSites(list);
      setSiteId((cur) => (cur && list.some((s) => s.id === cur) ? cur : list[0]?.id || null));
      setState("ready");
    } catch {
      setState((s) => (s === "ready" ? s : "error"));
    }
  }, [platform]);
  useEffect(() => { loadSites(); }, [loadSites]);

  const site = useMemo(() => sites.find((s) => s.id === siteId) || null, [sites, siteId]);

  const loadForms = useCallback(async () => {
    if (!siteId) return;
    try {
      setForms(await websiteCaptureApi.listForms(siteId));
      setFormsState("ready");
    } catch {
      setFormsState((s) => (s === "ready" ? s : "error"));
    }
  }, [siteId]);
  useEffect(() => { setFormsState("loading"); setForms([]); loadForms(); }, [loadForms]);

  // New forms and the first script visit arrive on their own; refresh while the tab is visible.
  useEffect(() => {
    if (!siteId || openForm) return undefined;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") { loadSites(); loadForms(); }
    }, 10000);
    return () => clearInterval(t);
  }, [siteId, openForm, loadSites, loadForms]);

  const refreshAll = async () => { await Promise.all([loadSites(), loadForms()]); };
  const status = sites.length === 0 ? "not_configured" : sites.some((s) => s.enabled && s.installed) ? "connected" : sites.some((s) => s.enabled) ? "pending" : "disabled";

  return (
    <DetailShell integrationKey={key} title={copy.title} status={state === "ready" ? status : undefined} description={copy.description}
      actions={state === "ready" && sites.length > 0 && !adding && <Button variant="outline" size="sm" onClick={() => setAdding(true)}><Plus /> Add website</Button>}>
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load your websites." onRetry={loadSites} />}

      {state === "ready" && (sites.length === 0 || adding) && (
        <Panel id="add" title={sites.length === 0 ? `Connect your ${platform ? PLATFORM_NAME[platform] : ""} website`.replace("  ", " ") : "Add another website"}
          description="You get one script for the website. It finds every form on it by itself; nothing becomes a lead until you map a form and turn it on.">
          {sites.length === 0 && (
            <ol className="grid gap-2 text-sm text-foreground sm:grid-cols-3">
              {["Add the website and copy its script", "Paste the script in the site’s head", "Submit a form, map its fields, turn it on"].map((t, i) => (
                <li key={t} className="flex items-start gap-2 rounded-md border border-border p-3">
                  <span className="tabular grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-2xs font-semibold text-primary-foreground" aria-hidden>{i + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          )}
          <AddSite fixedPlatform={platform} onCancel={sites.length ? () => setAdding(false) : undefined}
            onCreated={(s) => { setAdding(false); setSites((list) => [s, ...list]); setSiteId(s.id); }} />
        </Panel>
      )}

      {state === "ready" && sites.length > 1 && (
        <div className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-card p-1" role="tablist" aria-label="Websites">
          {sites.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === siteId} onClick={() => setSiteId(s.id)}
              className={cn("flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                s.id === siteId ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
              <span className="h-4 w-4" aria-hidden>{key === "website" ? getIntegrationLogo(PLATFORM_KEY[s.platform], "h-4 w-4") : <Globe className="h-4 w-4" />}</span>
              <span className="max-w-[12rem] truncate">{s.name}</span>
              <span className={cn("h-1.5 w-1.5 rounded-full", s.installed && s.enabled ? "bg-success" : s.enabled ? "bg-warning" : "bg-muted-foreground/40")} aria-label={s.installed && s.enabled ? "running" : s.enabled ? "waiting for script" : "paused"} />
              {s.newFormCount > 0 && <span className="tabular rounded-full bg-warning/15 px-1.5 text-2xs text-foreground">{s.newFormCount} new</span>}
            </button>
          ))}
        </div>
      )}

      {state === "ready" && site && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono text-foreground">{site.domain}</span>
            {key === "website" && <span>{PLATFORM_NAME[site.platform]}</span>}
            <span className="tabular">{site.formCount} forms, {site.activeFormCount} on</span>
            <span className="tabular">{site.leadCount} leads</span>
            {site.lastLeadAt && <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden /> Last lead {ago(site.lastLeadAt)}</span>}
            {!site.enabled && <Status tone="muted">Capture paused</Status>}
          </div>
          <InstallPanel site={site} onChecked={loadSites} />
          <FormsPanel site={site} forms={forms} state={formsState} onReload={refreshAll} onOpen={setOpenForm} />
          <SiteSettings site={site} onSaved={(s) => setSites((list) => list.map((x) => (x.id === s.id ? s : x)))}
            onRemoved={() => { setSiteId(null); loadSites(); }} />
        </>
      )}

      {state === "ready" && <WebhookSection integrationKey={key} />}

      <FormMappingSheet formId={openForm} onClose={() => setOpenForm(null)} onChanged={refreshAll} />
    </DetailShell>
  );
}
