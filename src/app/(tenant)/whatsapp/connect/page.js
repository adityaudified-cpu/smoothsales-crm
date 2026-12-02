"use client";

import React, { useEffect, useState } from "react";
import {
  Plus, RefreshCw, MoreHorizontal, Star, ShieldCheck, Pencil, KeyRound, ExternalLink, Unplug,
  AlertTriangle, Smartphone, Cloud, Loader2, QrCode, RotateCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useWaAccounts } from "../wa-accounts-context";
import { whatsappAccountsApi, whatsappTemplatesApi, whatsappInboxApi } from "@/lib/api/whatsapp";
import { MetaAppSettings } from "@/components/whatsapp/meta-app-settings";
import { ConnectNumberDialog } from "@/components/whatsapp/connect-number-dialog";
import { QrLinkDialog } from "@/components/whatsapp/qr-link-dialog";
import { cn } from "@/lib/utils";

const WEBHOOK_FIELDS = [
  ["messages", "Incoming messages and delivery ticks"],
  ["smb_message_echoes", "Replies typed in the WhatsApp Business app (coexistence)"],
  ["message_template_status_update", "Template approved / rejected"],
  ["message_template_quality_update", "Template quality changes"],
  ["template_category_update", "Template category changes"],
];

const QUALITY_TONE = { GREEN: "text-success", YELLOW: "text-foreground", RED: "text-destructive" };

const TYPE = {
  WEB_QR: { icon: QrCode, label: "QR linked", hint: "Personal / Business app" },
  BUSINESS_APP: { icon: Smartphone, label: "Business app + API", hint: "Meta coexistence" },
  CLOUD_API: { icon: Cloud, label: "Business API", hint: "Meta Cloud API" },
};

/** Connection state of a number, in the product's tick language. */
function StateMark({ acc }) {
  const map = {
    CONNECTED: { dot: "bg-success", text: "Connected", tone: "text-success" },
    PENDING: { dot: "bg-warning", text: "Waiting for QR scan", tone: "text-foreground" },
    ERROR: { dot: "bg-destructive", text: acc.isQr ? "Disconnected" : "Needs attention", tone: "text-destructive" },
    DISCONNECTED: { dot: "bg-muted-foreground/50", text: "Removed", tone: "text-muted-foreground" },
  };
  const s = map[acc.status] || map.ERROR;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", s.tone)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} aria-hidden />{s.text}
    </span>
  );
}

/** "Workspace default" / "Review first" / "Auto lead" for one number. */
function LeadCaptureSelect({ acc, workspaceAuto, onChanged }) {
  const [busy, setBusy] = useState(false);
  const value = acc.autoLead === null || acc.autoLead === undefined ? "default" : acc.autoLead ? "auto" : "review";
  const change = async (v) => {
    setBusy(true);
    try {
      await whatsappAccountsApi.setAutoLead(acc.id, v === "default" ? null : v === "auto");
      toast.success("Lead capture updated");
      onChanged();
    } catch (e) {
      toast.error(e?.message || "Only admins can change this");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Select value={value} onValueChange={change} disabled={busy}>
      <SelectTrigger className="h-8 text-xs w-full sm:w-[190px]" aria-label={`New chats on ${acc.label}`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="review" className="text-xs">Review new chats first</SelectItem>
        <SelectItem value="auto" className="text-xs">Every new chat is a lead</SelectItem>
        <SelectItem value="default" className="text-xs">Workspace default ({workspaceAuto ? "lead" : "review"})</SelectItem>
      </SelectContent>
    </Select>
  );
}

function NumberRow({ acc, workspaceAuto, onChanged, onRename, onToken, onDisconnect, onRelink }) {
  const [busy, setBusy] = useState(null);
  const run = async (key, fn, ok) => {
    setBusy(key);
    try { await fn(); toast.success(ok); onChanged(); } catch (e) { toast.error(e?.message || "Action failed"); } finally { setBusy(null); }
  };
  const t = TYPE[acc.connectionType] || TYPE.CLOUD_API;
  const TypeIcon = t.icon;
  const needsScan = acc.isQr && acc.status !== "CONNECTED";
  return (
    <li className="px-4 py-3 space-y-2">
      <div className="grid grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_190px_150px] gap-x-4 gap-y-2 items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold truncate">{acc.label}</span>
            {acc.isDefault && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-2xs font-medium text-accent-foreground">
                <Star className="h-3 w-3" aria-hidden /> Default
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-muted-foreground tabular truncate">{acc.number || (acc.isQr ? "Number appears after the scan" : acc.phoneNumberId)}</p>
        </div>
        <div className="hidden md:block text-xs space-y-0.5">
          <p className="flex items-center gap-1.5 font-medium"><TypeIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />{t.label}</p>
          <p className="text-muted-foreground truncate">{acc.verifiedName || t.hint}</p>
        </div>
        <div className="hidden md:block text-xs space-y-0.5">
          <StateMark acc={acc} />
          {acc.isQr ? (
            <p className="text-muted-foreground">No templates · no 24h limit</p>
          ) : (
            <p className="text-muted-foreground">
              Quality <span className={cn("font-medium", QUALITY_TONE[acc.qualityRating] || "")}>{acc.qualityRating || "—"}</span>
              {acc.messagingLimit && <> · {acc.messagingLimit.replace("TIER_", "").replace("_", " ")}/day</>}
            </p>
          )}
        </div>
        <div className="hidden md:block">
          <LeadCaptureSelect acc={acc} workspaceAuto={workspaceAuto} onChanged={onChanged} />
        </div>
        <div className="flex items-center justify-end gap-1">
          {needsScan && (
            <Button size="sm" variant={acc.status === "PENDING" ? "default" : "outline"} className="h-8 text-xs" onClick={() => onRelink(acc)}>
              <QrCode /> {acc.status === "PENDING" ? "Show QR" : "Reconnect"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${acc.label}`} disabled={Boolean(busy)}>
                {busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {!acc.isDefault && acc.status === "CONNECTED" && (
                <DropdownMenuItem onClick={() => run("default", () => whatsappAccountsApi.makeDefault(acc.id), "Default number changed")}>
                  <Star className="h-4 w-4" /> Make default
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => run("verify", () => whatsappAccountsApi.verify(acc.id), acc.isQr ? "Status refreshed" : "Checked with Meta")}>
                {acc.isQr ? <RotateCw className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />} {acc.isQr ? "Refresh status" : "Re-check with Meta"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onRename(acc)}><Pencil className="h-4 w-4" /> Rename</DropdownMenuItem>
              {acc.isQr ? (
                <DropdownMenuItem onClick={() => onRelink(acc)}><QrCode className="h-4 w-4" /> Scan QR again</DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuItem onClick={() => onToken(acc)}><KeyRound className="h-4 w-4" /> Replace access token</DropdownMenuItem>
                  {acc.templateManagerUrl && (
                    <DropdownMenuItem asChild>
                      <a href={acc.templateManagerUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> Templates in Meta</a>
                    </DropdownMenuItem>
                  )}
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDisconnect(acc)}>
                <Unplug className="h-4 w-4" /> Disconnect
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {/* Small screens: type, state and lead capture under the name */}
      <div className="md:hidden flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        <span className="flex items-center gap-1.5"><TypeIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />{t.label}</span>
        <StateMark acc={acc} />
        <div className="w-full"><LeadCaptureSelect acc={acc} workspaceAuto={workspaceAuto} onChanged={onChanged} /></div>
      </div>
      {(acc.lastError || (!acc.isQr && !acc.webhookSubscribed)) && (
        <p className="flex items-start gap-1.5 text-2xs text-foreground">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
          {acc.lastError || "App is not subscribed to this business account's webhooks yet — use “Re-check with Meta”."}
        </p>
      )}
    </li>
  );
}

export default function WhatsAppConnectPage() {
  const { accounts, isLoading, error, refreshAccounts } = useWaAccounts();
  const [connectOpen, setConnectOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrAccount, setQrAccount] = useState(null);
  const [qrEnabled, setQrEnabled] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [tokenFor, setTokenFor] = useState(null);
  const [disconnecting, setDisconnecting] = useState(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    whatsappInboxApi.settings().then(setSettings).catch(() => setSettings({ inboundAutoLead: false, error: true }));
    whatsappAccountsApi.qrConfig().then((c) => setQrEnabled(Boolean(c?.enabled))).catch(() => setQrEnabled(false));
  }, []);

  const cloudCount = accounts.filter((a) => !a.isQr).length;
  const qrCount = accounts.length - cloudCount;

  const syncTemplates = async () => {
    setSyncing(true);
    try {
      const list = await whatsappTemplatesApi.syncAll();
      toast.success(`${list.length} templates synced from Meta`);
    } catch (e) {
      toast.error(e?.message || "Template sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const saveDialog = async () => {
    setSaving(true);
    try {
      if (renaming) {
        await whatsappAccountsApi.rename(renaming.id, draft);
        toast.success("Number renamed");
        setRenaming(null);
      } else if (tokenFor) {
        await whatsappAccountsApi.updateToken(tokenFor.id, draft);
        toast.success("Token replaced");
        setTokenFor(null);
      } else if (disconnecting) {
        await whatsappAccountsApi.disconnect(disconnecting.id);
        toast.success(`${disconnecting.label} disconnected`);
        setDisconnecting(null);
      }
      setDraft("");
      refreshAccounts();
    } catch (e) {
      toast.error(e?.message || "Action failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleAutoLead = async (v) => {
    const prev = settings;
    setSettings((s) => ({ ...s, inboundAutoLead: v }));
    try {
      setSettings(await whatsappInboxApi.updateSettings({ inboundAutoLead: v }));
    } catch (e) {
      setSettings(prev);
      toast.error(e?.status === 403 ? "Only admins can change this" : e?.message || "Could not save the setting");
    }
  };

  const openQr = (acc = null) => { setQrAccount(acc); setQrOpen(true); };
  const dialogOpen = Boolean(renaming || tokenFor || disconnecting);
  const qrOff = qrEnabled === false;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">WhatsApp numbers</h1>
            <p className="text-sm text-muted-foreground">Link as many numbers as you need. Every number is its own channel in Chats and Campaigns.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {cloudCount > 0 && (
              <Button variant="ghost" size="sm" onClick={syncTemplates} disabled={syncing}>
                <RefreshCw className={cn(syncing && "animate-spin")} /> Sync templates
              </Button>
            )}
            <Button variant={qrOff ? "default" : "outline"} size="sm" onClick={() => setConnectOpen(true)}><Cloud /> Add Business API number</Button>
            {!qrOff && (
              <Button size="sm" onClick={() => openQr(null)} disabled={qrEnabled === null}>
                <QrCode /> Link by QR code
              </Button>
            )}
          </div>
        </header>

        {qrOff && (
          <div role="status" className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">Linking a number by QR code is not available yet</p>
              <p className="text-xs text-muted-foreground">
                You can add a WhatsApp Business API number now. QR linking starts working once the server administrator turns on the WhatsApp QR service.
              </p>
            </div>
          </div>
        )}

        {/* Numbers register */}
        <section className="rounded-lg border border-border bg-card" aria-labelledby="numbers-h">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border">
            <h2 id="numbers-h" className="text-sm font-semibold">
              Numbers <span className="text-muted-foreground font-normal tabular">({accounts.length})</span>
            </h2>
            {accounts.length > 0 && (
              <p className="text-2xs text-muted-foreground tabular">{qrCount} QR linked · {cloudCount} Business API</p>
            )}
          </div>
          {accounts.length > 0 && (
            <div className="hidden md:grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_190px_150px] gap-x-4 px-4 py-2 border-b border-border text-2xs uppercase tracking-wider text-muted-foreground font-medium">
              <span>Number</span><span>Type</span><span>Status</span><span>New chats</span><span className="sr-only">Actions</span>
            </div>
          )}
          {isLoading ? (
            <ul className="divide-y divide-border" aria-busy="true">
              {[0, 1].map((i) => (
                <li key={i} className="px-4 py-3 flex items-center gap-4">
                  <div className="space-y-1.5 flex-1"><div className="h-3.5 w-40 rounded bg-muted animate-pulse" /><div className="h-3 w-28 rounded bg-muted animate-pulse" /></div>
                  <div className="h-8 w-8 rounded bg-muted animate-pulse" />
                </li>
              ))}
            </ul>
          ) : error ? (
            <div className="px-4 py-8 text-center space-y-2">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={refreshAccounts}>Retry</Button>
            </div>
          ) : accounts.length === 0 ? (
            <div className="px-4 py-10 sm:px-6 space-y-4 max-w-2xl mx-auto">
              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-foreground">No numbers linked yet</p>
                <p className="text-xs text-muted-foreground">Add your first number to start chatting and running campaigns.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <button type="button" onClick={() => openQr(null)} disabled={qrOff || qrEnabled === null}
                  className={cn("text-left rounded-lg border p-4 space-y-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    qrOff ? "cursor-not-allowed border-dashed border-border bg-muted/30" : "border-primary/40 bg-accent/60 hover:bg-accent")}>
                  <QrCode className={cn("h-5 w-5", qrOff ? "text-muted-foreground" : "text-primary")} aria-hidden />
                  <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    Personal or Business app number
                    {qrOff && <span className="rounded-sm border border-border px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">Not available yet</span>}
                  </span>
                  <span className="block text-xs text-muted-foreground">Scan a QR code, like WhatsApp Web. Ready in a minute, keeps working on the phone.</span>
                </button>
                <button type="button" onClick={() => setConnectOpen(true)}
                  className={cn("text-left rounded-lg border p-4 space-y-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    qrOff ? "border-primary/40 bg-accent/60 hover:bg-accent" : "border-border hover:bg-muted/60")}>
                  <Cloud className={cn("h-5 w-5", qrOff ? "text-primary" : "text-muted-foreground")} aria-hidden />
                  <span className="block text-sm font-semibold text-foreground">WhatsApp Business API number</span>
                  <span className="block text-xs text-muted-foreground">Meta Cloud API: approved templates and large campaigns. Needs Meta Business Manager.</span>
                </button>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {accounts.map((acc) => (
                <NumberRow key={acc.id} acc={acc} workspaceAuto={Boolean(settings?.inboundAutoLead)} onChanged={refreshAccounts}
                  onRename={(a) => { setDraft(a.label); setRenaming(a); }}
                  onToken={(a) => { setDraft(""); setTokenFor(a); }}
                  onDisconnect={(a) => setDisconnecting(a)}
                  onRelink={(a) => openQr(a)} />
              ))}
            </ul>
          )}
        </section>

        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-6 items-start">
          {/* Workspace lead rule */}
          <section className="rounded-lg border border-border bg-card p-5 space-y-3" aria-labelledby="rules-h">
            <h2 id="rules-h" className="text-sm font-semibold">New people who message you</h2>
            <label className="flex items-start justify-between gap-4">
              <span className="space-y-0.5">
                <span className="block text-xs font-medium">Workspace default: add to leads automatically</span>
                <span className="block text-2xs text-muted-foreground">
                  Off: they wait in Chats under “To review” and an agent picks “Add to leads” or “Not a lead”. Each number can override this.
                  Click-to-WhatsApp ad replies and campaign replies are always leads.
                </span>
              </span>
              <Switch checked={Boolean(settings?.inboundAutoLead)} onCheckedChange={toggleAutoLead} disabled={!settings} aria-label="Add new WhatsApp contacts to leads automatically" />
            </label>
          </section>

          {/* Meta app — only needed for Business API numbers */}
          <div className="space-y-2">
            <p className="text-2xs uppercase tracking-wider text-muted-foreground font-medium">For Business API numbers only</p>
            <MetaAppSettings fields={WEBHOOK_FIELDS} />
          </div>
        </div>
      </div>

      <ConnectNumberDialog open={connectOpen} onOpenChange={setConnectOpen} onConnected={() => refreshAccounts()} />
      <QrLinkDialog open={qrOpen} onOpenChange={(v) => { setQrOpen(v); if (!v) refreshAccounts(); }} account={qrAccount}
        onLinked={() => { refreshAccounts(); toast.success("WhatsApp number linked"); }} />

      <Dialog open={dialogOpen} onOpenChange={(v) => { if (!v) { setRenaming(null); setTokenFor(null); setDisconnecting(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader className="text-left">
            <DialogTitle className="text-base font-semibold">
              {renaming ? "Rename number" : tokenFor ? "Replace access token" : `Disconnect ${disconnecting?.label}?`}
            </DialogTitle>
            <DialogDescription>
              {disconnecting
                ? disconnecting.isQr
                  ? "The CRM is removed from the phone's Linked devices. Chats and campaign history stay in the CRM."
                  : "Chats and campaign history stay in the CRM. You can connect the number again later."
                : tokenFor ? "Paste a new permanent System User token. It is checked with Meta before saving." : "Shown to your team in the inbox and campaign builder."}
            </DialogDescription>
          </DialogHeader>
          {!disconnecting && (
            <div className="space-y-1.5">
              <Label htmlFor="num-dialog-input" className="text-xs">{renaming ? "Name" : "Access token"}</Label>
              <Input id="num-dialog-input" value={draft} onChange={(e) => setDraft(e.target.value)} type={tokenFor ? "password" : "text"}
                autoComplete="off" className={cn("h-9 text-sm", tokenFor && "font-mono")} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => { setRenaming(null); setTokenFor(null); setDisconnecting(null); }}>Cancel</Button>
            <Button size="sm" variant={disconnecting ? "destructive" : "default"} onClick={saveDialog} disabled={saving || (!disconnecting && !draft.trim())}>
              {saving && <Loader2 className="animate-spin" />} {disconnecting ? "Disconnect" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
