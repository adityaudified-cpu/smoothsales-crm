"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarClock, Check, ExternalLink, MapPinned, MessageCircle, Phone, Plus, Video, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { remindersApi } from "@/lib/api/customers";
import { cn } from "@/lib/utils";
import { Panel, PanelError, ago, announceLeadUpdated, stamp, toDate, toLocalInput } from "./lead-detail-ui";

const TYPES = [
  { value: "FOLLOW_UP", label: "Follow-up", icon: Bell },
  { value: "CALL", label: "Call", icon: Phone },
  { value: "WHATSAPP", label: "WhatsApp", icon: MessageCircle },
  { value: "SITE_VISIT", label: "Site visit", icon: MapPinned },
  { value: "OTHER", label: "Task", icon: CalendarClock },
];
const TYPE = Object.fromEntries(TYPES.map((t) => [t.value, t]));
const OPEN = new Set(["PENDING", "SENT", "SNOOZED"]);

function at(daysAhead, hours) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hours, 0, 0, 0);
  return d;
}
const QUICK = [
  { label: "In 2 hours", build: () => new Date(Date.now() + 2 * 3600000) },
  { label: "Tomorrow 10 AM", build: () => at(1, 10) },
  { label: "Tomorrow 4 PM", build: () => at(1, 16) },
  { label: "Next Monday", build: () => at(((8 - new Date().getDay()) % 7) || 7, 10) },
];

/**
 * The lead's reminders (follow-ups, calls, visits, tasks). Each one shows up in the owner's
 * follow-up list; the soonest open one is the lead's next follow-up.
 */
export function LeadTasksCard({ customerId, defaultTitle }) {
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const [form, setForm] = useState({ type: "FOLLOW_UP", title: "", due: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await remindersApi.forCustomer(customerId);
      setItems(Array.isArray(res) ? res : res?.content || []);
      setState("ready");
    } catch (e) {
      setError(e?.message || "Could not load follow-ups");
      setState("error");
    }
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  const open = items.filter((r) => OPEN.has(r.status)).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  const done = items.filter((r) => r.status === "COMPLETED").sort((a, b) => new Date(b.completedAt || b.dueAt) - new Date(a.completedAt || a.dueAt));

  const create = async (event) => {
    event?.preventDefault();
    const due = toDate(form.due);
    if (!due) return setFormError("Pick when it is due");
    if (due < new Date(Date.now() - 60000)) return setFormError("Pick a time in the future");
    const title = form.title.trim() || `${TYPE[form.type].label}${defaultTitle ? ` · ${defaultTitle}` : ""}`;
    setSaving(true);
    setFormError("");
    try {
      await remindersApi.create({ customerId, title: title.slice(0, 200), dueAt: due.toISOString(), type: form.type });
      toast.success(`${TYPE[form.type].label} set for ${stamp(due, "EEE dd MMM, h:mm a")}`);
      setForm({ type: "FOLLOW_UP", title: "", due: "" });
      setAdding(false);
      await load();
      announceLeadUpdated({ id: customerId });
    } catch (e) {
      setFormError(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const act = async (reminder, kind) => {
    setBusy(reminder.id);
    try {
      if (kind === "complete") await remindersApi.complete(reminder.id);
      else await remindersApi.remove(reminder.id);
      toast.success(kind === "complete" ? "Marked done" : "Cancelled");
      await load();
      announceLeadUpdated({ id: customerId });
    } catch (e) {
      toast.error(kind === "complete" ? "Could not mark it done" : "Could not cancel it", { description: e?.message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title="Follow-ups & tasks"
      icon={Bell}
      action={!adding && state === "ready" && (
        <Button size="sm" variant="ghost" onClick={() => setAdding(true)} className="-mr-2 h-8 gap-1 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden />Add
        </Button>
      )}
    >
      {state === "loading" && <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>}
      {state === "error" && <PanelError message={error} onRetry={load} />}

      {state === "ready" && adding && (
        <form onSubmit={create} className="mb-3 space-y-3 rounded-md border border-border bg-muted/30 p-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <div className="space-y-1">
              <Label htmlFor="task-type" className="text-xs">Type</Label>
              <Select value={form.type} onValueChange={(type) => setForm((f) => ({ ...f, type }))}>
                <SelectTrigger id="task-type" className="h-9 text-[13px]"><SelectValue /></SelectTrigger>
                <SelectContent>{TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="task-title" className="text-xs">What to do <span className="text-muted-foreground">(optional)</span></Label>
              <Input id="task-title" value={form.title} maxLength={200} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g. Share the price sheet" className="h-9 text-[13px]" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="task-due" className="text-xs">Due</Label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <Button key={q.label} type="button" size="sm" variant="outline" className="h-8 text-xs"
                  onClick={() => setForm((f) => ({ ...f, due: toLocalInput(q.build()) }))}>
                  {q.label}
                </Button>
              ))}
            </div>
            <Input id="task-due" type="datetime-local" value={form.due} onChange={(e) => setForm((f) => ({ ...f, due: e.target.value }))}
              aria-invalid={Boolean(formError)} aria-describedby={formError ? "task-error" : undefined} className="h-9 text-[13px]" />
          </div>
          {formError && <p id="task-error" role="alert" className="text-xs text-destructive">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => { setAdding(false); setFormError(""); }}>Cancel</Button>
            <Button type="submit" size="sm" className="h-8" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      )}

      {state === "ready" && open.length === 0 && !adding && (
        <div className="flex flex-col items-start gap-2">
          <p className="text-[13px] text-muted-foreground">No follow-up planned. Leads without a next step go cold.</p>
          <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden />Plan a follow-up
          </Button>
        </div>
      )}

      {state === "ready" && open.length > 0 && (
        <ul className="space-y-2">
          {open.map((r) => {
            const Icon = TYPE[r.type]?.icon || Bell;
            const overdue = new Date(r.dueAt) < new Date();
            return (
              <li key={r.id} className={cn("flex items-start gap-3 rounded-md border p-2.5", overdue ? "border-destructive/40 bg-destructive/5" : "border-border")}>
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", overdue ? "text-destructive" : "text-muted-foreground")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[13px] font-medium text-foreground">{r.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    <span className={cn(overdue && "font-medium text-destructive")}>{overdue ? `Overdue · ${ago(r.dueAt)}` : `Due ${ago(r.dueAt)}`}</span>
                    {" · "}{stamp(r.dueAt, "EEE dd MMM, h:mm a")}
                    {r.userName && <> · {r.userName}</>}
                  </p>
                  {r.location && /^https?:\/\//i.test(r.location) && (
                    <a
                      href={r.location}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Video className="h-3 w-3" aria-hidden />
                      Join meeting
                      <ExternalLink className="h-2.5 w-2.5" aria-hidden />
                    </a>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy === r.id} onClick={() => act(r, "complete")} aria-label={`Mark "${r.title}" done`}>
                    <Check className="h-4 w-4" aria-hidden />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground" disabled={busy === r.id} onClick={() => act(r, "cancel")} aria-label={`Cancel "${r.title}"`}>
                    <X className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {state === "ready" && done.length > 0 && (
        <div className="mt-3 border-t border-border pt-2">
          <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}
            className="rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {showDone ? "Hide" : "Show"} {done.length} done
          </button>
          {showDone && (
            <ul className="mt-2 space-y-1.5">
              {done.map((r) => (
                <li key={r.id} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
                  <span className="min-w-0 break-words"><span className="line-through">{r.title}</span> · {stamp(r.completedAt || r.dueAt, "dd MMM")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}
