"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Globe, Loader2, MessageSquareText, RefreshCw, Send } from "lucide-react";
import { format, isSameDay } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { isApiMode } from "@/lib/api/client";
import { websiteChatApi, subscribeWebsiteChat } from "@/lib/api/website-chat";
import { cn } from "@/lib/utils";

const ONLINE_MS = 45_000; // the widget polls every 3–15 s; silence for 45 s means the visitor left

function online(conv) {
  return conv?.visitorLastSeenAt && Date.now() - new Date(conv.visitorLastSeenAt).getTime() < ONLINE_MS;
}

function dayLabel(d) {
  const now = new Date();
  if (isSameDay(d, now)) return "Today";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (isSameDay(d, y)) return "Yesterday";
  return format(d, "d MMM yyyy");
}

/**
 * Website live-chat thread of one lead, with a reply box. Renders nothing for leads that never
 * chatted. Live via the workspace socket; polls every 20 s as a fallback.
 */
export function WebsiteChatPanel({ leadId }) {
  const [state, setState] = useState("loading"); // loading | ready | error | none
  const [data, setData] = useState({ conversations: [], messages: [] });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [, tick] = useState(0);
  const listRef = useRef(null);
  const cardRef = useRef(null);
  const scrolledIntoView = useRef(false);

  const load = useCallback(async (signal) => {
    if (!leadId || !isApiMode()) { setState("none"); return; }
    try {
      const r = await websiteChatApi.leadChat(leadId, { signal });
      const next = { conversations: r?.conversations || [], messages: r?.messages || [] };
      setData(next);
      setState(next.conversations.length ? "ready" : "none");
    } catch (e) {
      if (e?.name === "AbortError") return;
      setState((s) => (s === "ready" ? s : e?.status === 403 || e?.status === 404 ? "none" : "error"));
    }
  }, [leadId]);

  useEffect(() => {
    const ctl = new AbortController();
    load(ctl.signal);
    const t = setInterval(() => { load(); tick((n) => n + 1); }, 20_000);
    return () => { ctl.abort(); clearInterval(t); };
  }, [load]);

  useEffect(() => subscribeWebsiteChat((ev) => {
    if (ev?.customerId !== String(leadId)) return;
    if (ev.message) {
      setData((d) => (d.messages.some((m) => m.id === ev.message.id) ? d : { ...d, messages: [...d.messages, ev.message] }));
    }
    load();
  }), [leadId, load]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [data.messages.length]);

  useEffect(() => {
    const wantsChat = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "chat";
    if (state === "ready" && wantsChat && !scrolledIntoView.current) {
      scrolledIntoView.current = true;
      cardRef.current?.scrollIntoView({ block: "start" });
      cardRef.current?.querySelector("textarea")?.focus({ preventScroll: true });
    }
  }, [state]);

  if (state === "none" || state === "loading") return null;

  const current = data.conversations[data.conversations.length - 1];
  const isOnline = online(current);

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || !current || sending) return;
    setSending(true);
    try {
      const m = await websiteChatApi.reply(current.id, body);
      setData((d) => (d.messages.some((x) => x.id === m.id) ? d : { ...d, messages: [...d.messages, m] }));
      setText("");
    } catch (err) {
      toast.error(err?.message || "Reply not sent");
    } finally {
      setSending(false);
    }
  };

  let lastDay = null;

  return (
    <Card ref={cardRef} id="lead-website-chat" className="border-border shadow-sm scroll-mt-3">
      <CardHeader className="px-4 py-3 pb-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <MessageSquareText className="h-3.5 w-3.5 text-primary" aria-hidden />Website chat
          </h3>
          <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
            <span className={cn("h-2 w-2 rounded-full", isOnline ? "bg-success" : "bg-muted-foreground/40")} aria-hidden />
            {isOnline ? "Visitor is on your site" : "Visitor offline · sees replies when they return"}
          </span>
        </div>
        {current?.pageUrl && (
          <p className="mt-1 flex min-w-0 items-center gap-1 text-2xs text-muted-foreground">
            <Globe className="h-3 w-3 shrink-0" aria-hidden />
            <span className="shrink-0">Started on</span>
            <a href={current.pageUrl} target="_blank" rel="noopener noreferrer" className="truncate font-mono text-foreground underline-offset-2 hover:underline">{current.pageUrl}</a>
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-2 p-4 pt-0">
        {state === "error" && (
          <div role="alert" className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 px-3 py-2 text-xs">
            Could not load the chat.
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => load()}><RefreshCw className="h-3 w-3" />Retry</Button>
          </div>
        )}
        <div ref={listRef} role="log" aria-label="Website chat messages" tabIndex={0}
          className="max-h-80 min-h-24 space-y-1.5 overflow-y-auto rounded-md border border-border bg-background p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {data.messages.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">The visitor opened a chat but has not written yet.</p>}
          {data.messages.map((m) => {
            const at = new Date(m.createdAt);
            const day = dayLabel(at);
            const showDay = day !== lastDay;
            lastDay = day;
            const visitor = m.direction === "INBOUND";
            return (
              <div key={m.id}>
                {showDay && <p className="py-1 text-center text-2xs font-medium uppercase tracking-wider text-muted-foreground">{day}</p>}
                <div className={cn("flex flex-col", visitor ? "items-start" : "items-end")}>
                  <p className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-1.5 text-xs leading-relaxed",
                    visitor ? "rounded-bl-sm border border-border bg-card text-foreground" : "rounded-br-sm bg-primary text-primary-foreground")}>
                    {m.body}
                  </p>
                  <span className="mt-0.5 text-2xs text-muted-foreground tabular">
                    {visitor ? "Visitor" : (m.sentByName || "Team")} · {format(at, "h:mm a")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
        <form onSubmit={send} className="flex items-end gap-2">
          <Textarea rows={2} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }}
            aria-label="Reply to the visitor" placeholder="Reply… (Enter to send, Shift+Enter for a new line)" className="resize-none text-xs" />
          <Button type="submit" size="sm" disabled={!text.trim() || sending} className="h-9 gap-1.5 text-xs">
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}Send
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
