"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, KeyRound, Link2, Plus, Send, Trash2, Unplug, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getIntegrationCatalog, listWebhookAudit, rotateWebhookKey, testLead } from "@/lib/api/integrations";
import { INTEGRATION_CATALOG } from "@/lib/integrations-catalog";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";
import { DeliveryLog } from "./delivery-log";
import { CodeBlock, Confirm, CopyField, DetailShell, Empty, LoadError, Panel, Rows, Saving, useIntegration } from "./shared";

/** Targets LeadFieldExtractor and WebhookLeadService understand. Anything unmapped is kept as a custom field. */
const TARGET_GROUPS = [
  ["Contact", [["name", "Full name"], ["firstName", "First name"], ["lastName", "Last name"], ["phone", "Phone"], ["email", "Email"]]],
  ["Lead details", [["city", "City / location"], ["company", "Company"], ["message", "Message / notes"], ["budget", "Budget"], ["campaign", "Campaign"]]],
  ["Other", [["ignore", "Don't import"]]],
];
const TARGET_LABEL = Object.fromEntries(TARGET_GROUPS.flatMap(([, l]) => l));
const TRACKING = /^(utm_.*|gclid|gbraid|wbraid|fbclid|fbc|fbp|_.*|form_id|page_url|landing_page|referrer|timestamp|submitted_at)$/i;

/** Apps Script for a Google Sheet: every new row (form or typed) is posted once, with the header row as keys. */
const sheetScript = (url) => `// SmoothSales: send each new row of this sheet as a lead.
// 1. Extensions → Apps Script, paste this, replace WEBHOOK_URL, Save.
// 2. Triggers (clock icon) → Add trigger → onNewRow → From spreadsheet → On change.
//    For a sheet filled by Google Forms, choose "On form submit" instead.
const WEBHOOK_URL = "${url || "PASTE_YOUR_WEBHOOK_URL"}";
const SENT_COLUMN = "SmoothSales";

function onNewRow() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  const rows = sheet.getDataRange().getValues();
  const head = rows[0].map(String);
  let sent = head.indexOf(SENT_COLUMN);
  if (sent < 0) { sent = head.length; sheet.getRange(1, sent + 1).setValue(SENT_COLUMN); }
  for (let r = 1; r < rows.length; r++) {
    if (rows[r][sent] || rows[r].every((v) => v === "")) continue;
    const lead = {};
    head.forEach((h, i) => { if (h && i !== sent && rows[r][i] !== "") lead[h] = String(rows[r][i]); });
    const res = UrlFetchApp.fetch(WEBHOOK_URL, {
      method: "post", contentType: "application/json", payload: JSON.stringify(lead), muteHttpExceptions: true,
    });
    sheet.getRange(r + 1, sent + 1).setValue(res.getResponseCode() < 300 ? "Sent " + new Date().toISOString() : "Error " + res.getResponseCode());
  }
}`;

/** Apps Script for a Google Form: each response is posted with question titles as keys. */
const formScript = (url) => `// SmoothSales: send each Google Form response as a lead.
// 1. In the form: ⋮ → Script editor, paste this, replace WEBHOOK_URL, Save.
// 2. Triggers (clock icon) → Add trigger → onFormSubmit → From form → On form submit.
const WEBHOOK_URL = "${url || "PASTE_YOUR_WEBHOOK_URL"}";

function onFormSubmit(e) {
  const lead = { form_id: FormApp.getActiveForm().getId() };
  const email = e.response.getRespondentEmail();
  if (email) lead["Email"] = email;
  e.response.getItemResponses().forEach((r) => {
    const v = r.getResponse();
    lead[r.getItem().getTitle()] = Array.isArray(v) ? v.join(", ") : String(v);
  });
  UrlFetchApp.fetch(WEBHOOK_URL, { method: "post", contentType: "application/json", payload: JSON.stringify(lead), muteHttpExceptions: true });
}`;

const curl = (url) => `curl -X POST "${url || "PASTE_YOUR_WEBHOOK_URL"}" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"Test Lead","phone":"+919876543210","email":"test@example.com","city":"Pune","message":"Interested"}'`;

function NewUrlDialog({ value, onClose }) {
  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Copy your webhook URL</DialogTitle>
          <DialogDescription>The key in this URL is shown only now. Anyone with it can add leads, so keep it private.</DialogDescription>
        </DialogHeader>
        <CopyField label="Webhook URL" value={value?.webhookUrl} />
        <DialogFooter><Button size="sm" onClick={onClose}>I saved it</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Webhook({ integrationKey, data, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(null);
  const [shown, setShown] = useState(null); // the full URL, kept for the scripts while the page is open
  const create = async () => {
    setBusy(true);
    try {
      const r = await rotateWebhookKey(integrationKey);
      setFresh(r);
      setShown(r.webhookUrl);
      await onChanged();
    } catch (e) {
      toast.error(e?.message || "Could not create the URL");
    } finally {
      setBusy(false);
    }
  };
  const has = !!data.webhookUrlMasked;
  const url = shown || null;
  const script = integrationKey === "google_sheets" ? ["Apps Script (Sheet)", sheetScript(url)]
    : integrationKey === "google_forms" ? ["Apps Script (Form)", formScript(url)] : null;

  return (
    <Panel id="wh" title="Webhook URL" description="Send leads here with an HTTPS POST (JSON or form data). Each one is checked, matched against existing leads and assigned."
      action={has ? (
        <Confirm trigger={<Button variant="outline" size="sm" disabled={busy}><KeyRound /> New URL</Button>}
          title="Create a new webhook URL?" action="Create new URL" onConfirm={create}
          description="The current URL stops working immediately. Update it everywhere that sends leads here." />
      ) : <Button size="sm" onClick={create} disabled={busy}><Saving on={busy} />{!busy && <Link2 />} Create webhook URL</Button>}>
      {has ? <CopyField label="Webhook URL" value={shown || data.webhookUrlMasked} canCopy={!!shown} />
        : <Empty>No URL yet. Create one, then paste it into the tool that sends your leads.</Empty>}
      {has && !shown && <p className="text-xs text-muted-foreground">The key is hidden after it is first shown. Lost it? Create a new URL.</p>}
      {has && (
        <Tabs defaultValue={script ? "script" : "curl"} className="space-y-3">
          <TabsList>
            {script && <TabsTrigger value="script">{script[0]}</TabsTrigger>}
            <TabsTrigger value="curl">Test with curl</TabsTrigger>
          </TabsList>
          {script && <TabsContent value="script"><CodeBlock code={script[1]} label={script[0]} /></TabsContent>}
          <TabsContent value="curl"><CodeBlock code={curl(url)} label="curl command" /></TabsContent>
          {!shown && <p className="text-xs text-muted-foreground">Replace PASTE_YOUR_WEBHOOK_URL with the URL you saved.</p>}
        </Tabs>
      )}
      <NewUrlDialog value={fresh} onClose={() => setFresh(null)} />
    </Panel>
  );
}

function Mapping({ integrationKey, data, save, busy }) {
  const [rows, setRows] = useState(() => (data.config?.fieldMappings || []).map((m) => ({ sourceKey: m.sourceKey || "", targetField: m.targetField || "message" })));
  const [seen, setSeen] = useState([]);
  useEffect(() => {
    // Keys from recent deliveries, so people pick instead of typing.
    listWebhookAudit(integrationKey).then((list) => {
      const keys = new Set();
      (Array.isArray(list) ? list : []).slice(0, 20).forEach((e) => {
        try {
          const p = typeof e.payload === "string" ? JSON.parse(e.payload) : e.payload;
          if (p && typeof p === "object") Object.keys(p).forEach((k) => { if (!TRACKING.test(k)) keys.add(k); });
        } catch { /* form-encoded payloads are skipped */ }
      });
      setSeen([...keys]);
    }).catch(() => setSeen([]));
  }, [integrationKey]);

  const patch = (i, p) => setRows((s) => s.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const used = {};
  rows.forEach((r) => { if (r.targetField !== "ignore") used[r.targetField] = (used[r.targetField] || 0) + 1; });
  const clash = Object.values(used).some((n) => n > 1);
  const unmapped = seen.filter((k) => !rows.some((r) => r.sourceKey.toLowerCase() === k.toLowerCase()));
  const submit = () => save({ config: { ...data.config, fieldMappings: rows.filter((r) => r.sourceKey.trim()).map((r) => ({ ...r, sourceKey: r.sourceKey.trim() })) } }, "Mapping saved");

  return (
    <Panel id="map" title="Field mapping"
      description="Common names (name, phone, mobile, email, city, message…) are matched automatically. Map anything else here. Fields you do not map are kept on the lead as custom fields."
      action={<Button size="sm" onClick={submit} disabled={!!busy || clash}><Saving on={busy === "save"} /> Save mapping</Button>}>
      {rows.length === 0 ? <Empty>No custom mapping. Automatic matching is used.</Empty> : (
        <ul className="space-y-2">
          {rows.map((r, i) => {
            const bad = r.targetField !== "ignore" && used[r.targetField] > 1;
            return (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
                <Input aria-label="Field name in the payload" value={r.sourceKey} onChange={(e) => patch(i, { sourceKey: e.target.value })} placeholder="Field name as sent, e.g. Mobile No" className="h-8 font-mono text-xs" list={`seen-${integrationKey}`} />
                <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                  <Select value={r.targetField} onValueChange={(v) => patch(i, { targetField: v })}>
                    <SelectTrigger className={cn("h-8 text-xs", bad && "border-destructive")} aria-label="Lead field" aria-invalid={bad || undefined}><SelectValue>{TARGET_LABEL[r.targetField] || r.targetField}</SelectValue></SelectTrigger>
                    <SelectContent>
                      {TARGET_GROUPS.map(([g, list], gi) => (
                        <SelectGroup key={g}>{gi > 0 && <SelectSeparator />}<SelectLabel className="text-2xs text-muted-foreground">{g}</SelectLabel>
                          {list.map(([v, l]) => <SelectItem key={v} value={v} className="text-xs">{l}</SelectItem>)}</SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                  {bad && <p className="mt-1 text-2xs text-destructive">Used by another field</p>}
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Remove mapping" onClick={() => setRows((s) => s.filter((_, j) => j !== i))}><Trash2 /></Button>
              </li>
            );
          })}
        </ul>
      )}
      <datalist id={`seen-${integrationKey}`}>{seen.map((k) => <option key={k} value={k} />)}</datalist>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setRows((s) => [...s, { sourceKey: "", targetField: "message" }])}><Plus /> Add mapping</Button>
        {unmapped.length > 0 && <span className="text-xs text-muted-foreground">Seen in recent deliveries:</span>}
        {unmapped.slice(0, 8).map((k) => (
          <button key={k} type="button" onClick={() => setRows((s) => [...s, { sourceKey: k, targetField: "message" }])}
            className="rounded-sm border border-border bg-muted/40 px-1.5 py-0.5 font-mono text-2xs text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            + {k}
          </button>
        ))}
      </div>
    </Panel>
  );
}

function TestLead({ integrationKey, enabled }) {
  const [f, setF] = useState({ name: "", phone: "", email: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const payload = Object.fromEntries(Object.entries(f).filter(([, v]) => v.trim()));
      setResult(await testLead(integrationKey, payload));
      toast.success("Test lead created");
    } catch (err) {
      toast.error(err?.message || "The test lead was not created");
    } finally {
      setBusy(false);
    }
  };
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Panel id="tl" title="Send a test lead" description="Runs these values through the same pipeline as a real delivery: mapping, duplicate check and assignment. It creates a real lead.">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        {[["name", "Name", "Test Lead"], ["phone", "Phone", "+91 98765 43210"], ["email", "Email", "test@example.com"], ["message", "Message", "Interested"]].map(([k, l, ph]) => (
          <div key={k} className="space-y-1.5">
            <Label htmlFor={`tl-${k}`} className="text-xs">{l}</Label>
            <Input id={`tl-${k}`} value={f[k]} onChange={set(k)} placeholder={ph} className="h-8 text-sm" type={k === "email" ? "email" : k === "phone" ? "tel" : "text"} />
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" size="sm" disabled={busy || !enabled || (!f.phone.trim() && !f.email.trim())} title={!enabled ? "Switch the integration on first" : undefined}>
            <Saving on={busy} />{!busy && <Send />} Create test lead
          </Button>
          {!enabled && <span className="text-xs text-muted-foreground">Switch the integration on to test it.</span>}
          {result?.leadId && (
            <Link href={`/leads/active/${encodeLeadId(result.leadId)}`} className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Open {result.name || "the lead"} <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          )}
        </div>
      </form>
    </Panel>
  );
}

function Credentials({ def, data, save, busy }) {
  const fields = def.fields || [];
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((x) => [x.name, x.secret ? "" : String(data.config?.[x.name] ?? "")])));
  const missing = fields.some((x) => x.required && !(x.secret ? values[x.name] || data.secretHints?.[x.name] : String(values[x.name] || "").trim()));
  const submit = (e) => {
    e.preventDefault();
    const config = { ...data.config };
    fields.forEach((x) => {
      const v = values[x.name];
      if (x.secret) { if (v) config[x.name] = v; } else config[x.name] = String(v || "").trim();
    });
    save({ config }, "Settings saved").then((ok) => ok && setValues((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, fields.find((x) => x.name === k)?.secret ? "" : v]))));
  };
  if (fields.length === 0) return null;
  return (
    <Panel id="cr" title="Credentials" description="Secrets are encrypted and never shown again. Leave a saved secret blank to keep it.">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        {fields.map((x) => (
          <div key={x.name} className="space-y-1.5">
            <Label htmlFor={`cr-${x.name}`} className="text-xs">{x.label}{x.required && <span className="text-destructive" aria-hidden> *</span>}</Label>
            <Input id={`cr-${x.name}`} type={x.secret ? "password" : "text"} autoComplete={x.secret ? "new-password" : "off"} required={x.required && !(x.secret && data.secretHints?.[x.name])}
              value={values[x.name]} onChange={(e) => setValues((s) => ({ ...s, [x.name]: e.target.value }))} className="h-8 font-mono text-xs"
              placeholder={x.secret && data.secretHints?.[x.name] ? `Saved (${data.secretHints[x.name]})` : undefined} aria-describedby={x.help ? `crh-${x.name}` : undefined} />
            {x.help && <p id={`crh-${x.name}`} className="text-xs text-muted-foreground">{x.help}</p>}
          </div>
        ))}
        <div className="flex justify-end sm:col-span-2"><Button type="submit" size="sm" disabled={!!busy || missing}><Saving on={busy === "save"} /> Save credentials</Button></div>
      </form>
    </Panel>
  );
}

function Setup({ item }) {
  if (!item?.setupSteps?.length) return null;
  return (
    <Panel id="st" title="How to connect" description={item.prerequisites?.length ? `You need: ${item.prerequisites.join("; ")}.` : undefined}
      action={item.docsUrl && item.docsUrl !== "#" ? (
        <a href={item.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-sm text-xs text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Provider docs <ExternalLink className="h-3 w-3" aria-hidden /><span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : null}>
      <ol className="space-y-2.5">
        {item.setupSteps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-border text-2xs font-semibold text-muted-foreground" aria-hidden>{i + 1}</span>
            <span className="min-w-0 text-sm"><span className="font-medium text-foreground">{s.title}.</span> <span className="text-muted-foreground">{s.desc}</span></span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** Any integration without a screen of its own: honest status, real test, real webhook key. */
export function GenericIntegrationDetail() {
  const { key } = useParams();
  const integrationKey = String(key).toLowerCase();
  const { state, data, busy, load, save, test, remove } = useIntegration(integrationKey);
  const [catalog, setCatalog] = useState(null);
  const loadCatalog = useCallback(() => getIntegrationCatalog().then((c) => setCatalog(Array.isArray(c) ? c : [])).catch(() => setCatalog([])), []);
  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  const def = useMemo(() => catalog?.find((d) => d.key === integrationKey), [catalog, integrationKey]);
  const item = INTEGRATION_CATALOG.find((x) => x.key === integrationKey);
  const title = def?.name || data?.name || item?.name || integrationKey;

  if (catalog && !def && state !== "loading") {
    return (
      <DetailShell integrationKey={integrationKey} title="Integration not found" description={`There is no integration called “${integrationKey}”.`}>
        <Empty><Link href="/integrations" className="text-primary hover:underline">Back to all integrations</Link></Empty>
      </DetailShell>
    );
  }

  const webhook = def?.kind === "LEAD_WEBHOOK";
  const canTest = def?.kind === "API_TOKEN" && data?.configured;
  const toggle = (on) => save({ enabled: on, config: data.config || {} }, on ? `${title} is on` : `${title} is paused`);

  return (
    <DetailShell integrationKey={integrationKey} title={title} status={data?.status}
      description={def?.description || item?.description}
      testMessage={data?.lastTestMessage} testedAt={data?.lastTestedAt} testOk={data?.lastTestStatus === "OK"}
      actions={state === "ready" && def?.available && def.kind !== "NATIVE" && (
        <>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Switch checked={!!data.enabled} onCheckedChange={toggle} disabled={!!busy || (!data.configured && !data.enabled)}
              title={!data.configured ? (webhook ? "Create the webhook URL first" : "Save the credentials first") : undefined} /> {webhook ? "Accept leads" : "Enabled"}
          </label>
          {canTest && <Button variant="outline" size="sm" onClick={test} disabled={!!busy}><Saving on={busy === "test"} />{busy !== "test" && <Zap />} Check connection</Button>}
          {data.configured && (
            <Confirm trigger={<Button variant="outline" size="sm" disabled={!!busy}><Unplug /> Disconnect</Button>}
              title={`Disconnect ${title}?`} action="Disconnect" onConfirm={remove}
              description={webhook ? "The webhook URL stops working and the mapping is deleted. Leads already created stay." : "Stored credentials are deleted. Leads already created stay."} />
          )}
        </>
      )}>
      {(state === "loading" || !catalog) && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load this integration." onRetry={load} />}
      {state === "ready" && def && !def.available && (
        <Empty>{title} is not available yet. It is listed so you know it is planned; it cannot be switched on.</Empty>
      )}
      {state === "ready" && def?.available && def.kind === "NATIVE" && (
        <Empty>{title} is set up on its own screen. {integrationKey === "whatsapp" && <Link className="text-primary hover:underline" href="/whatsapp/connect">Open WhatsApp numbers</Link>}</Empty>
      )}
      {state === "ready" && def?.available && def.kind !== "NATIVE" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            {webhook && <Webhook integrationKey={integrationKey} data={data} onChanged={load} />}
            {!webhook && <Credentials key={data.updatedAt || "new"} def={def} data={data} save={save} busy={busy} />}
            <Setup item={item} />
          </div>
          {webhook && (
            <div className="min-w-0 space-y-4">
              <Mapping key={data.updatedAt || "new"} integrationKey={integrationKey} data={data} save={save} busy={busy} />
              <TestLead integrationKey={integrationKey} enabled={!!data.enabled} />
            </div>
          )}
        </div>
      )}
      {state === "ready" && webhook && def?.available && (
        <DeliveryLog source={integrationKey} title="Deliveries" description={`The last 100 leads ${title} sent. Failed ones are retried automatically.`}
          emptyText="Nothing received yet. Send a test lead or a real one to see it here." />
      )}
    </DetailShell>
  );
}
