"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, CheckCircle2, RefreshCw, AlertTriangle, Smartphone, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { whatsappAccountsApi } from "@/lib/api/whatsapp";
import { cn } from "@/lib/utils";

const LEAD_MODES = [
  { value: false, title: "Review new chats first", text: "New people wait in the inbox. An agent marks each one “Add to leads” or “Not a lead”. Best for personal numbers." },
  { value: true, title: "Every new chat is a lead", text: "Anyone who messages this number is added to Leads straight away." },
];

const STEPS = [
  "Open WhatsApp on the phone that has this number",
  "Tap ⋮ (Android) or Settings (iPhone) → Linked devices → Link a device",
  "Point the phone at this code",
];

/**
 * Links a personal or WhatsApp Business app number by QR code, like WhatsApp Web.
 * New number: set name + lead capture → QR. Existing number (`account`): straight to a new QR.
 */
export function QrLinkDialog({ open, onOpenChange, account = null, onLinked }) {
  const [phase, setPhase] = useState("setup"); // setup | linking | linked
  const [label, setLabel] = useState("");
  const [autoLead, setAutoLead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accountId, setAccountId] = useState(null);
  const [link, setLink] = useState(null); // last /qr response
  const [pollError, setPollError] = useState(null);
  const createdHere = useRef(false);
  const linkedRef = useRef(false);

  const reset = useCallback(() => {
    setPhase("setup"); setLabel(""); setAutoLead(false); setBusy(false);
    setAccountId(null); setLink(null); setPollError(null);
    createdHere.current = false; linkedRef.current = false;
  }, []);

  // Re-link an existing number: skip the setup step.
  useEffect(() => {
    if (!open) return;
    reset();
    if (!account) return;
    setAccountId(account.id);
    setPhase("linking");
    whatsappAccountsApi.relink(account.id).then(setLink).catch((e) => setPollError(e?.message || "Could not start linking"));
  }, [open, account, reset]);

  // Poll the link state while the QR is on screen.
  useEffect(() => {
    if (!open || phase !== "linking" || !accountId) return;
    let stop = false;
    const tick = async () => {
      try {
        const s = await whatsappAccountsApi.linkStatus(accountId);
        if (stop) return;
        setLink(s);
        setPollError(null);
        if (s.state === "connected" && !linkedRef.current) {
          linkedRef.current = true;
          setPhase("linked");
          onLinked?.(s.account);
        }
      } catch (e) {
        if (!stop) setPollError(e?.message || "Lost contact with the server");
      }
    };
    tick();
    const t = setInterval(tick, 2000);
    return () => { stop = true; clearInterval(t); };
  }, [open, phase, accountId, onLinked]);

  const start = async () => {
    setBusy(true);
    try {
      const acc = await whatsappAccountsApi.createQr({ label: label.trim() || undefined, autoLead });
      createdHere.current = true;
      setAccountId(String(acc.id));
      setPhase("linking");
    } catch (e) {
      toast.error(e?.message || "Could not start linking");
    } finally {
      setBusy(false);
    }
  };

  const newCode = async () => {
    setBusy(true);
    setLink(null);
    try {
      setLink(await whatsappAccountsApi.relink(accountId));
      setPollError(null);
    } catch (e) {
      setPollError(e?.message || "Could not create a new code");
    } finally {
      setBusy(false);
    }
  };

  // Closing before the scan removes a number created in this dialog (no half-linked rows).
  const close = (v) => {
    if (v) return;
    if (createdHere.current && !linkedRef.current && accountId) {
      whatsappAccountsApi.disconnect(accountId).catch(() => {});
    }
    onOpenChange(false);
  };

  const state = link?.state;
  const expired = state === "qr_timeout" || state === "logged_out" || state === "not_started";
  const failed = state === "error";

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base font-semibold">
            {account ? `Reconnect ${account.label}` : "Link a WhatsApp number by QR code"}
          </DialogTitle>
          <DialogDescription>
            Works with personal and WhatsApp Business app numbers. The phone keeps working as usual — the CRM becomes a linked device, like WhatsApp Web.
          </DialogDescription>
        </DialogHeader>

        {phase === "setup" && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="qr-label" className="text-xs">Name for this number (optional)</Label>
              <Input id="qr-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={100}
                placeholder="Rahul's phone, Pune sales line…" className="h-9 text-sm" />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-medium mb-1.5">When someone new messages this number</legend>
              <div className="grid sm:grid-cols-2 gap-2" role="radiogroup">
                {LEAD_MODES.map((m) => (
                  <button key={String(m.value)} type="button" role="radio" aria-checked={autoLead === m.value} onClick={() => setAutoLead(m.value)}
                    className={cn("text-left rounded-md border p-3 space-y-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      autoLead === m.value ? "border-primary bg-accent" : "border-border hover:bg-muted/60")}>
                    <span className="block text-xs font-semibold">{m.title}</span>
                    <span className="block text-2xs text-muted-foreground leading-snug">{m.text}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-2xs leading-relaxed">
              <ShieldAlert className="h-4 w-4 text-warning shrink-0" aria-hidden />
              <span>
                This uses WhatsApp Web, not Meta&apos;s official API. Chatting and replying are safe; bulk messages to people who don&apos;t know you can get the number restricted by WhatsApp.
                Campaigns from QR numbers are sent slowly with a daily limit. For large broadcasts use a WhatsApp Business API number.
              </span>
            </p>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => close(false)}>Cancel</Button>
              <Button size="sm" onClick={start} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Show QR code</Button>
            </DialogFooter>
          </div>
        )}

        {phase === "linking" && (
          <div className="grid sm:grid-cols-[288px_1fr] gap-6 items-center">
            <div className="relative mx-auto h-[288px] w-[288px] rounded-lg border border-border bg-card p-3 flex items-center justify-center" aria-live="polite">
              {state === "qr" && link?.qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={link.qrDataUrl} alt="WhatsApp link QR code — scan it with the phone" className="h-full w-full rounded-sm [image-rendering:pixelated]" />
              ) : expired || failed ? (
                <div className="text-center space-y-3 px-4">
                  <AlertTriangle className="h-6 w-6 mx-auto text-warning" aria-hidden />
                  <p className="text-sm font-medium">{failed ? "WhatsApp closed the link" : "The code expired"}</p>
                  {link?.error && <p className="text-2xs text-muted-foreground">{link.error}</p>}
                  <Button size="sm" onClick={newCode} disabled={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} New QR code
                  </Button>
                </div>
              ) : pollError && !link ? (
                <div className="text-center space-y-3 px-4">
                  <AlertTriangle className="h-6 w-6 mx-auto text-destructive" aria-hidden />
                  <p className="text-xs text-destructive">{pollError}</p>
                  <Button size="sm" variant="outline" onClick={newCode} disabled={busy}>Try again</Button>
                </div>
              ) : (
                <div className="text-center space-y-2" aria-busy="true">
                  <Loader2 className="h-6 w-6 mx-auto animate-spin text-muted-foreground" aria-hidden />
                  <p className="text-xs text-muted-foreground">{state === "starting" && link?.qrNumber > 0 ? "Phone scanned — finishing…" : "Preparing the code…"}</p>
                </div>
              )}
            </div>
            <div className="space-y-4">
              <ol className="space-y-3">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex gap-3 text-sm">
                    <span className="h-6 w-6 shrink-0 rounded-full border border-border text-2xs font-semibold flex items-center justify-center tabular">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
              {state === "qr" && (
                <p className="text-2xs text-muted-foreground tabular">
                  The code refreshes by itself · {Math.max(0, (link.maxQr || 6) - (link.qrNumber || 1))} more before it stops
                </p>
              )}
              {pollError && link && <p className="text-2xs text-destructive">{pollError}</p>}
              <p className="flex items-start gap-2 text-2xs text-muted-foreground">
                <Smartphone className="h-3.5 w-3.5 shrink-0 mt-px" aria-hidden />
                Keep the phone connected to the internet at least once every 14 days, or WhatsApp unlinks the CRM.
              </p>
            </div>
          </div>
        )}

        {phase === "linked" && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-md border border-border p-4">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0" aria-hidden />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Linked</p>
                <p className="font-mono text-sm tabular">{link?.account?.displayPhoneNumber || (link?.phone ? `+${link.phone}` : "")}</p>
                <p className="text-xs text-muted-foreground">
                  New messages to this number now appear in WhatsApp → Chats. Old chats are not imported.
                </p>
              </div>
            </div>
            <DialogFooter><Button size="sm" onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
