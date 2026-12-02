"use client";

import { useEffect, useId, useState } from "react";
import { AlertTriangle, Check, Copy, Eye, EyeOff, Loader2, Pencil, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { whatsappAppSettingsApi } from "@/lib/api/whatsapp";

const EMPTY = { appId: "", appSecret: "", signupConfigId: "", verifyToken: "" };

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const mask = (v) => (v ? "•".repeat(Math.min(24, Math.max(8, v.length))) : "");

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Your browser blocked copying. Reveal the value and copy it by hand.");
    }
  };
  return (
    <button type="button" onClick={copy} aria-label={`Copy ${label}`}
      className="shrink-0 rounded p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function RevealButton({ shown, onToggle, label }) {
  return (
    <button type="button" onClick={onToggle} aria-label={`${shown ? "Hide" : "Show"} ${label}`} aria-pressed={shown}
      className="shrink-0 rounded p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
    </button>
  );
}

/** One saved value, read-only. Secrets stay masked until the eye is pressed. */
function SavedValue({ label, value, secret = false, copy = true, empty = "Not set" }) {
  const [shown, setShown] = useState(false);
  const display = !value ? empty : secret && !shown ? mask(value) : value;
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="flex h-9 items-center gap-1 rounded-md border border-border bg-input-background pl-3 pr-1">
        <code className={cn("flex-1 truncate font-mono text-xs", value ? "text-foreground" : "text-muted-foreground")}
          title={value && (!secret || shown) ? value : undefined}>{display}</code>
        {value && secret && <RevealButton shown={shown} onToggle={() => setShown((s) => !s)} label={label} />}
        {value && copy && <CopyButton value={value} label={label} />}
      </dd>
    </div>
  );
}

/** Text input for a secret, hidden by default with an eye toggle. */
function SecretInput({ id, value, onChange, placeholder, label, extra }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="flex gap-1.5">
      <div className="relative flex-1">
        <Input id={id} type={shown ? "text" : "password"} autoComplete="new-password" spellCheck={false}
          value={value} onChange={onChange} placeholder={placeholder} className="h-9 pr-9 font-mono text-xs" />
        <div className="absolute inset-y-0 right-1 flex items-center">
          <RevealButton shown={shown} onToggle={() => setShown((s) => !s)} label={label} />
        </div>
      </div>
      {extra}
    </div>
  );
}

/** The workspace's Meta app: credentials for signup, webhooks and template samples. Admins only. */
export function MetaAppSettings({ fields = [], product = "whatsapp" }) {
  const leads = product === "leads";
  const ids = useId();
  const [state, setState] = useState("loading"); // loading | ready | hidden | error
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  // Never pre-filled: the form only holds what the admin types in this session.
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const configured = !!saved?.appId;

  const load = () => {
    setState("loading");
    whatsappAppSettingsApi.get()
      .then((d) => { setSaved(d); setEditing(!d?.appId); setState("ready"); })
      .catch((e) => setState(e?.status === 403 ? "hidden" : "error"));
  };
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const cancel = () => { setForm(EMPTY); setEditing(false); };

  const problem = (() => {
    const appId = form.appId.trim();
    if (!configured && !appId) return "Enter the App ID.";
    if (appId && !/^\d{5,32}$/.test(appId)) return "App ID is the numeric ID from App settings → Basic.";
    if (form.signupConfigId.trim() && !/^\d{5,32}$/.test(form.signupConfigId.trim())) return "Configuration ID is numeric.";
    if ((!configured || (appId && appId !== saved.appId)) && !form.appSecret.trim()) return "Enter the App Secret that belongs to this App ID.";
    if (form.verifyToken.trim() && form.verifyToken.trim().length < 12) return "Verify token must be at least 12 characters.";
    return null;
  })();
  const dirty = Object.values(form).some((v) => v.trim());

  const save = async (e) => {
    e.preventDefault();
    if (problem) return;
    setSaving(true);
    try {
      // Blank fields keep what is saved; the server would treat a blank App ID as "remove the app".
      const body = {
        appId: form.appId.trim() || saved?.appId || "",
        appSecret: form.appSecret.trim(),
        signupConfigId: form.signupConfigId.trim() || saved?.signupConfigId || "",
        verifyToken: form.verifyToken.trim(),
      };
      setSaved(await whatsappAppSettingsApi.save(body));
      setForm(EMPTY);
      setEditing(false);
      toast.success("Meta app checked and saved");
    } catch (err) {
      toast.error(err?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (state === "hidden") {
    return (
      <section className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-foreground">Meta app and webhook</h2>
        <p className="mt-1 text-xs text-muted-foreground">Only workspace admins can see and change these settings.</p>
      </section>
    );
  }

  const signed = leads ? saved?.leadWebhookSigned : saved?.webhookSigned;
  const callbackUrl = leads ? saved?.leadWebhookUrl : saved?.webhookUrl;

  return (
    <section className="space-y-5 rounded-lg border border-border bg-card p-5" aria-labelledby={`${ids}-h`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 id={`${ids}-h`} className="text-sm font-semibold text-foreground">Meta app and webhook</h2>
          <p className="max-w-prose text-xs text-muted-foreground">
            {leads
              ? "From developers.facebook.com: your app, then App settings and Webhooks. The same app is used for WhatsApp."
              : "From developers.facebook.com: your app, then App settings and WhatsApp configuration. Needed once per workspace."}
          </p>
        </div>
        {state === "ready" && configured && !editing && (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil /> Edit</Button>
        )}
      </div>

      {state === "loading" && (
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading Meta app settings">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-md bg-muted" />)}
        </div>
      )}
      {state === "error" && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 p-3">
          <p className="text-sm text-foreground">Could not load the Meta app settings.</p>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw /> Retry</Button>
        </div>
      )}

      {state === "ready" && (
        <>
          {configured && !editing && (
            <dl className="grid gap-4 sm:grid-cols-2">
              <SavedValue label="App ID" value={saved.appId} />
              <div className="min-w-0 space-y-1">
                <dt className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">App Secret</dt>
                <dd className="flex h-9 items-center gap-2 rounded-md border border-border bg-input-background px-3 text-xs">
                  {saved.appSecretSet
                    ? <><ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden /> <span className="text-foreground">Saved and encrypted</span></>
                    : <><AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden /> <span className="text-foreground">Not set</span></>}
                </dd>
              </div>
              {!leads && <SavedValue label="Embedded Signup configuration ID" value={saved.signupConfigId} />}
            </dl>
          )}

          {editing && (
            <form onSubmit={save} className="space-y-4" noValidate>
              {configured && (
                <p className="text-xs text-muted-foreground">Fill in only what you want to change. Empty fields keep the saved value.</p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`${ids}-id`} className="text-xs">App ID</Label>
                  <Input id={`${ids}-id`} inputMode="numeric" autoComplete="off" value={form.appId} onChange={set("appId")} className="h-9 font-mono text-xs"
                    placeholder={configured ? "Keep the saved App ID" : "App settings → Basic → App ID"} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`${ids}-secret`} className="text-xs">App Secret</Label>
                  <SecretInput id={`${ids}-secret`} value={form.appSecret} onChange={set("appSecret")} label="App Secret"
                    placeholder={saved?.appSecretSet ? "Keep the saved App Secret" : "App settings → Basic → App Secret"} />
                </div>
                {!leads && (
                  <div className="space-y-1.5">
                    <Label htmlFor={`${ids}-config`} className="text-xs">Embedded Signup configuration ID</Label>
                    <Input id={`${ids}-config`} inputMode="numeric" autoComplete="off" value={form.signupConfigId} onChange={set("signupConfigId")} className="h-9 font-mono text-xs"
                      placeholder={saved?.signupConfigId ? "Keep the saved configuration ID" : "Facebook Login for Business → Configurations"} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor={`${ids}-verify`} className="text-xs">Webhook verify token</Label>
                  <SecretInput id={`${ids}-verify`} value={form.verifyToken} onChange={set("verifyToken")} label="verify token"
                    placeholder={saved?.verifyToken ? "Keep the saved token" : "Leave empty to generate one"}
                    extra={(
                      <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" title="Generate a new token"
                        aria-label="Generate a new verify token" onClick={() => setForm((s) => ({ ...s, verifyToken: newToken() }))}><RefreshCw /></Button>
                    )} />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {problem && dirty && <p role="alert" className="mr-auto text-xs text-destructive">{problem}</p>}
                {configured && <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={saving}>Cancel</Button>}
                <Button type="submit" size="sm" disabled={saving || !!problem || !dirty}>
                  {saving && <Loader2 className="animate-spin" />} Check &amp; save
                </Button>
              </div>
            </form>
          )}

          <p className="flex items-center gap-1.5 text-xs text-foreground">
            {signed
              ? <><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden /> Incoming events are signature-checked</>
              : <><AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden /> {leads ? "Add the App Secret. Lead notifications are refused without it" : "Add the App Secret so fake messages cannot be posted to your inbox"}</>}
          </p>

          <div className="space-y-4 border-t border-border pt-5">
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-foreground">Webhook setup in Meta</h3>
              <p className="text-xs text-muted-foreground">Paste these two values in your app&apos;s webhook settings, then subscribe to the fields below.</p>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <SavedValue label="Callback URL" value={callbackUrl} empty="Available after the server URL is set" />
              <SavedValue label="Verify token" value={saved.verifyToken} secret empty="Created when you save the app" />
            </dl>
            {fields.length > 0 && (
              <div className="space-y-2">
                <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">Subscribe to these webhook fields</p>
                <ul className="divide-y divide-border rounded-md border border-border">
                  {fields.map(([name, description]) => (
                    <li key={name} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:gap-3">
                      <code className="shrink-0 font-mono text-xs text-foreground sm:w-64">{name}</code>
                      <span className="text-xs text-muted-foreground">{description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
