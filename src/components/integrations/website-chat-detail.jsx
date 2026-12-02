"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { KeyRound, MessageCircle, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { websiteChatApi, subscribeWebsiteChat } from "@/lib/api/website-chat";
import { encodeLeadId } from "@/lib/lead-id-codec";
import { cn } from "@/lib/utils";
import { CodeBlock, Confirm, DetailShell, Empty, LoadError, Panel, Rows, Saving, Status, ago } from "./shared";

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Same rule the widget uses, so the preview shows the real text colour on the brand colour. */
function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111827" : "#ffffff";
}

function installSteps(snippet) {
  return [
    ["html", "Any website", "Paste it just before the closing </body> tag (or inside <head>) on every page where the chat should appear.", snippet],
    ["wordpress", "WordPress", "Install a header & footer plugin (for example WPCode), add a new snippet, paste the code and set it to load in the site footer. Or paste it before </body> in your theme's footer.php.", snippet],
    ["shopify", "Shopify", "Online Store → Themes → … → Edit code → layout/theme.liquid. Paste the code just above </body> and save.", snippet],
    ["gtm", "Google Tag Manager", "Tags → New → Custom HTML. Paste the code, set the trigger to All Pages, then Submit and Publish.", snippet],
    ["wix", "Wix / Squarespace", "Settings → Custom code (Wix) or Code injection (Squarespace). Add the code to the Body – end (footer) of all pages.", snippet],
  ];
}

function Preview({ f }) {
  const fg = textOn(HEX.test(f.color) ? f.color : "#0F766E");
  const c = HEX.test(f.color) ? f.color : "#0F766E";
  const initial = (f.brandName || "C").trim().charAt(0).toUpperCase();
  return (
    <div aria-label="Widget preview" role="img"
      className={cn("flex flex-col gap-3 rounded-lg border border-border bg-background p-4 min-h-[460px] justify-end", f.position === "left" ? "items-start" : "items-end")}>
      <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-border bg-card shadow-overlay">
        <div className="flex items-start gap-3 p-3.5" style={{ background: c, color: fg }}>
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20 text-sm font-bold">
            {initial}
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success ring-2" style={{ "--tw-ring-color": c }} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{f.brandName || "Chat"}</span>
            <span className="block truncate text-xs opacity-85">{f.agentName || "Our team"} · Online</span>
          </span>
          <X className="h-4 w-4 opacity-80" aria-hidden />
        </div>
        <div className="space-y-2 bg-muted/40 p-3">
          {f.welcomeMessage && <p className="max-w-[85%] rounded-xl rounded-bl-sm border border-border bg-card px-3 py-2 text-xs leading-relaxed text-foreground whitespace-pre-wrap">{f.welcomeMessage}</p>}
          <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm px-3 py-2 text-xs leading-relaxed" style={{ background: c, color: fg }}>Hi, I want to know the price.</div>
          {f.offlineMessage && <p className="max-w-[85%] rounded-xl rounded-bl-sm border border-border bg-card px-3 py-2 text-xs leading-relaxed text-foreground whitespace-pre-wrap">{f.offlineMessage}</p>}
        </div>
        <div className="flex items-center gap-2 border-t border-border p-2.5">
          <span className="h-8 flex-1 rounded-full border border-input px-3 text-xs leading-8 text-muted-foreground">Type a message</span>
          <span className="grid h-8 w-8 place-items-center rounded-full" style={{ background: c, color: fg }}><Send className="h-3.5 w-3.5" aria-hidden /></span>
        </div>
      </div>
      <span className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold shadow-panel" style={{ background: c, color: fg }}>
        <MessageCircle className="h-5 w-5" aria-hidden /> {f.launcherText || "Chat with us"}
      </span>
    </div>
  );
}

function RecentChats() {
  const [state, setState] = useState("loading");
  const [items, setItems] = useState([]);
  const load = useCallback(async () => {
    try {
      const list = await websiteChatApi.conversations({ size: 15 });
      setItems(Array.isArray(list) ? list : []);
      setState("ready");
    } catch (e) {
      setState(e?.status === 403 ? "forbidden" : "error");
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => subscribeWebsiteChat(() => load()), [load]);

  return (
    <Panel id="recent" title="Recent chats" description="Every chat is saved on its lead. Open the lead to reply.">
      {state === "loading" && <Rows count={3} />}
      {state === "error" && <LoadError message="Could not load chats." onRetry={load} />}
      {state === "forbidden" && <Empty>Only managers and admins see all chats. Your chats are on your leads.</Empty>}
      {state === "ready" && items.length === 0 && <Empty>No chats yet. Install the code and send a test message from your website.</Empty>}
      {state === "ready" && items.length > 0 && (
        <ul className="-mx-4 divide-y divide-border border-t border-border">
          {items.map((c) => (
            <li key={c.id}>
              <Link href={`/leads/active/${encodeLeadId(c.customerId)}?tab=chat`}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={cn("truncate text-sm text-foreground", c.unreadCount > 0 ? "font-semibold" : "font-medium")}>{c.customerName || "Visitor"}</span>
                    {c.customerPhone && <span className="font-mono text-xs text-muted-foreground">{c.customerPhone}</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{c.lastMessagePreview || "—"}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-2xs text-muted-foreground tabular">{ago(c.lastMessageAt)}</span>
                  {c.unreadCount > 0 && <span className="rounded-full bg-primary px-1.5 text-2xs font-semibold text-primary-foreground tabular" aria-label={`${c.unreadCount} unread`}>{c.unreadCount}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function WebsiteChatDetail() {
  const [state, setState] = useState("loading"); // loading | ready | error | forbidden
  const [w, setW] = useState(null);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(null);
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await websiteChatApi.widget();
      setW(data);
      setF({
        brandName: data.brandName || "", agentName: data.agentName || "", launcherText: data.launcherText || "",
        welcomeMessage: data.welcomeMessage || "", offlineMessage: data.offlineMessage || "", color: data.color || "#0F766E",
        position: data.position || "right", requireEmail: !!data.requireEmail, sites: (data.allowedDomains || []).join("\n"),
      });
      setState("ready");
    } catch (e) {
      setState(e?.status === 403 ? "forbidden" : "error");
    }
  }, []);
  useEffect(() => { load(); setOrigin(window.location.origin); }, [load]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const persist = async (body, message = "Saved") => {
    setBusy(Object.keys(body).length === 1 && "enabled" in body ? "toggle" : "save");
    try {
      setW(await websiteChatApi.updateWidget(body));
      toast.success(message);
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setBusy(null);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!HEX.test(f.color)) { toast.error("Colour must look like #0F766E"); return; }
    persist({
      brandName: f.brandName, agentName: f.agentName, launcherText: f.launcherText, welcomeMessage: f.welcomeMessage,
      offlineMessage: f.offlineMessage, color: f.color, position: f.position, requireEmail: f.requireEmail,
      allowedDomains: f.sites.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean),
    });
  };

  const rotate = async () => {
    const data = await websiteChatApi.rotateKey();
    setW(data);
    toast.success("New code issued. Replace the code on your website.");
  };

  const snippet = w ? `<!-- SmoothSales website chat -->\n<script src="${origin || "https://your-crm"}/chat-widget.js" data-key="${w.widgetKey}" async></script>` : "";
  const status = !w ? undefined : !w.enabled ? "disabled" : "connected";

  return (
    <DetailShell integrationKey="website_chat" title="Website Live Chat" status={state === "ready" ? status : undefined}
      description="A chat bubble on your website. A visitor who starts a chat becomes a lead, gets assigned like any other lead, and your team replies from the lead page."
      actions={state === "ready" && (
        <label className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Switch checked={!!w.enabled} disabled={!!busy} onCheckedChange={(on) => persist({ enabled: on }, on ? "Chat is live on your website" : "Chat is hidden from your website")} />
          {w.enabled ? "Live on website" : "Hidden"}
        </label>
      )}>
      {state === "loading" && <Rows count={6} />}
      {state === "error" && <LoadError message="Could not load the chat widget." onRetry={load} />}
      {state === "forbidden" && <Empty>You do not have access to integration settings. Ask a workspace admin.</Empty>}
      {state === "ready" && f && (
        <>
          {!w.enabled && (
            <p role="status" className="rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-xs text-foreground">
              The chat is switched off, so visitors do not see it yet. Install the code, then turn on <strong>Live on website</strong>.
            </p>
          )}
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-4">
              <Panel id="install" title="1. Add the code to your website"
                description="One line, on every page. It loads after the page, so it never slows your site down."
                action={(
                  <Confirm trigger={<Button variant="outline" size="sm"><KeyRound /> New code</Button>}
                    title="Issue a new code?" action="Issue new code" onConfirm={rotate}
                    description="The chat disappears from every site using the current code until you paste the new one. Existing chats stay on their leads." />
                )}>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" role="status">
                  {w.lastSeenAt
                    ? <><Status tone="success">Installed</Status><span className="text-muted-foreground">Last loaded {ago(w.lastSeenAt)} on</span><span className="font-mono text-foreground break-all">{w.lastSeenUrl}</span></>
                    : <><Status tone="muted">Not detected yet</Status><span className="text-muted-foreground">Open your website after adding the code; this updates within a minute.</span></>}
                </p>
                <Tabs defaultValue="html">
                  <TabsList className="h-auto flex-wrap">
                    {installSteps(snippet).map(([id, label]) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
                  </TabsList>
                  {installSteps(snippet).map(([id, , help, code]) => (
                    <TabsContent key={id} value={id} className="space-y-2">
                      <p className="text-xs text-muted-foreground max-w-prose">{help}</p>
                      <CodeBlock code={code} label="chat widget code" />
                    </TabsContent>
                  ))}
                </Tabs>
              </Panel>

              <form onSubmit={submit}>
                <Panel id="design" title="2. Look and messages" description="Changes show on your website within a few minutes."
                  action={<Button type="submit" size="sm" disabled={!!busy}><Saving on={busy === "save"} /> Save</Button>}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="wc-brand" className="text-xs">Business name</Label>
                      <Input id="wc-brand" maxLength={80} value={f.brandName} onChange={set("brandName")} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wc-agent" className="text-xs">Team name shown to visitors</Label>
                      <Input id="wc-agent" maxLength={80} value={f.agentName} onChange={set("agentName")} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wc-launch" className="text-xs">Button text</Label>
                      <Input id="wc-launch" maxLength={60} value={f.launcherText} onChange={set("launcherText")} className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wc-color" className="text-xs">Brand colour</Label>
                      <div className="flex items-center gap-2">
                        <input id="wc-color-pick" type="color" aria-label="Pick brand colour" value={HEX.test(f.color) ? f.color : "#0F766E"} onChange={set("color")}
                          className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-input-background p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                        <Input id="wc-color" value={f.color} onChange={set("color")} aria-invalid={!HEX.test(f.color)} className="h-8 font-mono text-xs" />
                      </div>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="wc-welcome" className="text-xs">Welcome message</Label>
                      <Textarea id="wc-welcome" rows={2} maxLength={300} value={f.welcomeMessage} onChange={set("welcomeMessage")} className="text-xs" />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="wc-after" className="text-xs">Reply after the visitor starts a chat</Label>
                      <Textarea id="wc-after" rows={2} maxLength={300} value={f.offlineMessage} onChange={set("offlineMessage")} className="text-xs" />
                      <p className="text-xs text-muted-foreground">Sent automatically by the widget. Tell visitors when to expect an answer.</p>
                    </div>
                    <fieldset className="space-y-1.5">
                      <legend className="text-xs font-medium text-foreground mb-1.5">Position</legend>
                      <div className="flex gap-1" role="radiogroup" aria-label="Position">
                        {[["left", "Bottom left"], ["right", "Bottom right"]].map(([v, l]) => (
                          <button key={v} type="button" role="radio" aria-checked={f.position === v} onClick={() => set("position")(v)}
                            className={cn("h-8 rounded-md border px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              f.position === v ? "border-primary bg-accent text-foreground" : "border-input text-muted-foreground hover:text-foreground")}>{l}</button>
                        ))}
                      </div>
                    </fieldset>
                    <label className="flex items-start gap-2 self-end text-xs text-foreground">
                      <Switch checked={f.requireEmail} onCheckedChange={set("requireEmail")} className="mt-0.5" />
                      <span><span className="font-medium">Ask for email too</span><span className="block text-muted-foreground">Name and phone are always required.</span></span>
                    </label>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="wc-sites" className="text-xs">Allowed websites (one per line)</Label>
                      <Textarea id="wc-sites" rows={3} value={f.sites} onChange={set("sites")} placeholder={"example.com\nshop.example.com"} className="font-mono text-xs" />
                      <p className="text-xs text-muted-foreground">The chat only opens on these sites. Leave empty to allow any site.</p>
                    </div>
                  </div>
                </Panel>
              </form>
            </div>

            <div className="space-y-4 lg:sticky lg:top-4">
              <Panel id="preview" title="Preview" description="What visitors see.">
                <Preview f={f} />
              </Panel>
            </div>
          </div>
          <RecentChats />
        </>
      )}
    </DetailShell>
  );
}
