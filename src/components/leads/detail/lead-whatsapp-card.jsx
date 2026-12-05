"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { whatsappAccountsApi, whatsappInboxApi, whatsappSendApi } from "@/lib/api/whatsapp";
import { mapAccount, accountName } from "@/app/(tenant)/whatsapp/wa-accounts-context";
import { Panel, PanelError, ago, announceLeadUpdated, stamp } from "./lead-detail-ui";

/**
 * Message the lead from the CRM. Business numbers (Cloud API) can send free text only within
 * 24 hours of the lead's last message; outside it the first message must be an approved
 * template, which is sent from the chat window. QR-linked numbers have no window.
 */
export function LeadWhatsAppCard({ customerId, blockedReason }) {
  const [accounts, setAccounts] = useState([]);
  const [contact, setContact] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [accountId, setAccountId] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [accs, c] = await Promise.all([whatsappAccountsApi.list(), whatsappInboxApi.getContact(customerId)]);
      const mapped = accs.map(mapAccount).filter((a) => a.status !== "DISCONNECTED");
      setAccounts(mapped);
      setContact(c);
      setAccountId((current) => current
        || (c?.lastAccountId && mapped.some((a) => a.id === String(c.lastAccountId)) ? String(c.lastAccountId) : "")
        || mapped.find((a) => a.isDefault)?.id || mapped[0]?.id || "");
      setState("ready");
    } catch (e) {
      setError(e?.message || "Could not load WhatsApp");
      setState("error");
    }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  const account = useMemo(() => accounts.find((a) => a.id === accountId) || null, [accounts, accountId]);
  const canFreeText = Boolean(account && (account.isQr || contact?.windowOpen));
  const chatHref = `/whatsapp/chat?customer=${encodeURIComponent(customerId)}`;

  const send = async (event) => {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      const msg = await whatsappSendApi.sendText({ customerId, body, accountId: account?.id });
      if (String(msg?.status || "").toUpperCase() === "FAILED") {
        toast.error("WhatsApp did not send it", { description: msg?.failureReason || "The number may be on DND or without consent." });
        return;
      }
      toast.success("Message sent");
      setText("");
      announceLeadUpdated({ id: customerId });
    } catch (e) {
      toast.error("Message not sent", { description: e?.message });
      if (/24|window|template/i.test(e?.message || "")) load();
    } finally {
      setSending(false);
    }
  };

  return (
    <Panel
      title="WhatsApp"
      icon={MessageCircle}
      action={state === "ready" && accounts.length > 0 && (
        <Button asChild size="sm" variant="ghost" className="-mr-2 h-8 gap-1 text-xs">
          <Link href={chatHref}>Open chat<ExternalLink className="h-3 w-3" aria-hidden /></Link>
        </Button>
      )}
    >
      {state === "loading" && <div className="space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-16 w-full" /></div>}
      {state === "error" && <PanelError message={error} onRetry={load} />}

      {state === "ready" && accounts.length === 0 && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-[13px] text-muted-foreground">Connect a WhatsApp number to message leads from the CRM.</p>
          <Button asChild size="sm" variant="outline" className="h-8 text-xs"><Link href="/whatsapp/connect">Connect a number</Link></Button>
        </div>
      )}

      {state === "ready" && accounts.length > 0 && blockedReason && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-foreground">{blockedReason}</p>
      )}

      {state === "ready" && accounts.length > 0 && !blockedReason && (
        <form onSubmit={send} className="space-y-3">
          {accounts.length > 1 && (
            <div className="space-y-1">
              <Label htmlFor="wa-from" className="text-xs">Send from</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger id="wa-from" className="h-9 text-[13px]"><SelectValue placeholder="Choose a number" /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id}>{accountName(a)}{a.isQr ? " (QR)" : ""}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            {account?.isQr
              ? "Linked by QR: you can message any time."
              : contact?.windowOpen
                ? <>Reply window open, closes {ago(contact.windowClosesAt)} ({stamp(contact.windowClosesAt, "h:mm a")}).</>
                : contact?.lastInboundAt
                  ? <>Last message from the lead {ago(contact.lastInboundAt)}. The 24-hour reply window is closed, so start with an approved template.</>
                  : "The lead has not messaged you yet, so the first message must be an approved template."}
          </p>

          {canFreeText ? (
            <>
              <Label htmlFor="wa-text" className="sr-only">Message</Label>
              <Textarea id="wa-text" rows={3} value={text} maxLength={4096} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(e); }}
                placeholder="Type a message…" className="resize-none text-[13px]" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">Ctrl + Enter to send</span>
                <Button type="submit" size="sm" className="h-8 gap-1.5" disabled={sending || !text.trim()}>
                  <Send className="h-3.5 w-3.5" aria-hidden />{sending ? "Sending…" : "Send"}
                </Button>
              </div>
            </>
          ) : (
            <Button asChild size="sm" className="h-8 gap-1.5">
              <Link href={chatHref}><Send className="h-3.5 w-3.5" aria-hidden />Send a template</Link>
            </Button>
          )}
        </form>
      )}
    </Panel>
  );
}
