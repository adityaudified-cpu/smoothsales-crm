"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, MessageCircle, MoreHorizontal,
  Phone, PhoneCall, SearchX, ShieldAlert, ShieldCheck, ShieldX, StickyNote, Trash2, Video,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PermissionGate } from "@/components/auth/permission-gate";
import { customersApi, usersApi } from "@/lib/api/customers";
import { customerToLead } from "@/lib/api/mappers";
import { decodeLeadId, encodeLeadId } from "@/lib/lead-id-codec";
import { leadNeighbours } from "@/lib/lead-queue";
import { useCallOutcome } from "@/lib/call-outcome-context";
import { cn } from "@/lib/utils";
import { LeadAttributionsModal } from "@/components/leads/LeadAttributionsModal";
import { GoogleMeetDialog } from "@/components/leads/google-meet-dialog";
import { LeadConversionsCard } from "@/components/leads/lead-conversions-card";
import { WebsiteChatPanel } from "@/components/leads/website-chat-panel";
import {
  CLOSED_STAGES, OPEN_STAGES, Panel, PanelError, STAGE_LABEL, ago, announceLeadUpdated, formatMoney, initials,
  sourceLabel, stamp, toDate,
} from "@/components/leads/detail/lead-detail-ui";
import { LeadTimeline } from "@/components/leads/detail/lead-timeline";
import { LeadTasksCard } from "@/components/leads/detail/lead-tasks-card";
import { LeadWhatsAppCard } from "@/components/leads/detail/lead-whatsapp-card";
import { LeadDocumentsCard } from "@/components/leads/detail/lead-documents-card";
import { LeadCustomFieldsCard, LeadProfileCard, LeadSourceCard } from "@/components/leads/detail/lead-profile-cards";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const leadHref = (id) => `/leads/active/${encodeLeadId(id)}`;

const CONSENTS = [
  { key: "callConsent", label: "OK to call" },
  { key: "whatsappConsent", label: "OK to WhatsApp" },
  { key: "emailConsent", label: "OK to email" },
  { key: "dndRegistered", label: "On DND (Do Not Disturb)", danger: true },
];

// ─── Stage bar ────────────────────────────────────────────────────────────────

function StageBar({ stage, onChange, busy }) {
  const index = OPEN_STAGES.findIndex((s) => s.value === stage);
  const closed = CLOSED_STAGES.some((s) => s.value === stage);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span id="stage-label" className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Stage</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs text-muted-foreground" disabled={busy}>
              Close lead<ChevronDown className="h-3 w-3" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {CLOSED_STAGES.map((s) => (
              <DropdownMenuItem key={s.value} disabled={stage === s.value} onSelect={() => onChange(s.value)}>Mark as {s.label.toLowerCase()}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ol aria-labelledby="stage-label" className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-7">
        {OPEN_STAGES.map((s, i) => {
          const current = s.value === stage;
          const past = !closed && index > i;
          return (
            <li key={s.value}>
              <button
                type="button"
                disabled={busy || current}
                aria-current={current ? "step" : undefined}
                onClick={() => onChange(s.value)}
                className={cn(
                  "flex h-9 w-full items-center justify-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-default",
                  current && "border-primary bg-primary text-primary-foreground",
                  past && "border-border bg-accent text-accent-foreground hover:bg-accent/70",
                  !current && !past && "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {past && <Check className="h-3 w-3 shrink-0" aria-hidden />}
                <span className="truncate">{s.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {closed && (
        <p className="text-xs text-muted-foreground">
          Closed as <span className="font-medium text-foreground">{STAGE_LABEL[stage]}</span>. Pick a stage above to reopen it.
        </p>
      )}
    </div>
  );
}

// ─── Note composer ────────────────────────────────────────────────────────────

function NoteComposer({ customerId, onAdded }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (event) => {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSaving(true);
    setError("");
    try {
      await customersApi.addNote(customerId, body);
      setText("");
      onAdded();
      toast.success("Note added");
    } catch (e) {
      setError(e?.message || "The note was not saved");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Panel title="Add a note" icon={StickyNote}>
      <form onSubmit={save} className="space-y-2">
        <Label htmlFor="lead-note" className="sr-only">Note</Label>
        <Textarea id="lead-note" rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save(e); }}
          placeholder="What did you learn? Requirement, objections, budget, who decides…" className="resize-none text-[13px]"
          aria-invalid={Boolean(error)} aria-describedby={error ? "note-error" : undefined} />
        {error && <p id="note-error" role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">Visible to everyone who can see this lead · Ctrl + Enter to save</span>
          <Button type="submit" size="sm" className="h-8" disabled={saving || !text.trim()}>{saving ? "Saving…" : "Add note"}</Button>
        </div>
      </form>
    </Panel>
  );
}

// ─── Consent ──────────────────────────────────────────────────────────────────

function ConsentCard({ customer, onSaved }) {
  const [busy, setBusy] = useState(null);
  const toggle = async (key, value) => {
    setBusy(key);
    const next = {
      dndRegistered: Boolean(customer.dndRegistered),
      callConsent: customer.callConsent !== false,
      whatsappConsent: customer.whatsappConsent !== false,
      emailConsent: Boolean(customer.emailConsent),
      [key]: value,
    };
    try {
      const saved = await customersApi.updateConsent(customer.id, next);
      onSaved(saved?.id ? saved : { ...customer, ...next });
      toast.success("Consent updated");
    } catch (e) {
      toast.error("Consent not saved", { description: e?.message });
    } finally {
      setBusy(null);
    }
  };
  const Icon = customer.dndRegistered ? ShieldX : ShieldCheck;
  return (
    <Panel title="Consent" icon={Icon}>
      {customer.dndRegistered && (
        <p className="mb-2 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />On DND: calls and WhatsApp are blocked.
        </p>
      )}
      <ul className="space-y-1">
        {CONSENTS.map((c) => {
          const checked = c.key === "dndRegistered" || c.key === "emailConsent" ? Boolean(customer[c.key]) : customer[c.key] !== false;
          return (
            <li key={c.key} className="flex min-h-9 items-center justify-between gap-3">
              <Label htmlFor={`consent-${c.key}`} className="text-[13px] font-normal">{c.label}</Label>
              <Switch id={`consent-${c.key}`} checked={checked} disabled={busy === c.key} onCheckedChange={(v) => toggle(c.key, v)}
                className={cn(c.danger && "data-[state=checked]:bg-destructive")} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1480px] space-y-4 pb-12" aria-busy="true" aria-label="Loading lead">
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-44 w-full rounded-lg" />
      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const raw = String(params?.id || "");
  const leadId = UUID.test(raw) ? raw : decodeLeadId(raw);
  const { openCallOutcomeDrawer } = useCallOutcome();

  const [customer, setCustomer] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | notfound | denied | error
  const [error, setError] = useState("");
  const [stageBusy, setStageBusy] = useState(false);
  const [owners, setOwners] = useState(null); // null = not loaded, [] = none / not allowed
  const [ownerBusy, setOwnerBusy] = useState(false);
  const [timelineKey, setTimelineKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [meetOpen, setMeetOpen] = useState(false);
  const [nav, setNav] = useState({ index: -1, total: 0, prevId: null, nextId: null });
  const reloadTimer = useRef(null);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!leadId) { setState("notfound"); return; }
    if (!quiet) setState("loading");
    try {
      const c = await customersApi.get(leadId);
      setCustomer(c);
      setState("ready");
    } catch (e) {
      if (quiet) return;
      if (e?.status === 404) setState("notfound");
      else if (e?.status === 403) setState("denied");
      else { setError(e?.message || "Could not load this lead"); setState("error"); }
    }
  }, [leadId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setNav(leadNeighbours(leadId)); }, [leadId]);

  // Other cards (follow-ups, WhatsApp, documents, call drawer) change the lead: refresh it quietly.
  // Events carrying the whole lead (stage set) come from this page's own saves and need no reload.
  useEffect(() => {
    const onUpdated = (e) => {
      const changed = e?.detail?.lead;
      if (changed?.id && String(changed.id) !== String(leadId)) return;
      if (changed?.lead_stage) return;
      clearTimeout(reloadTimer.current);
      reloadTimer.current = setTimeout(() => load({ quiet: true }), 300);
    };
    window.addEventListener("smoothsales:lead-updated", onUpdated);
    return () => { window.removeEventListener("smoothsales:lead-updated", onUpdated); clearTimeout(reloadTimer.current); };
  }, [load, leadId]);

  // Owners the user may assign to; a 403 just means they cannot reassign.
  useEffect(() => {
    usersApi.assignable()
      .then((list) => setOwners((Array.isArray(list) ? list : list?.content || [])
        .filter((u) => u.active !== false)
        .map((u) => ({ id: String(u.id), name: u.fullName || `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email }))))
      .catch(() => setOwners([]));
  }, []);

  // Shift+P / Shift+N step through the list the lead was opened from.
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === "p" && nav.prevId) { e.preventDefault(); router.push(leadHref(nav.prevId)); }
      if (k === "n" && nav.nextId) { e.preventDefault(); router.push(leadHref(nav.nextId)); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, router]);

  // A save returned the updated lead: show it, and tell the activity list and leads cache.
  const saved = useCallback((c) => {
    if (!c?.id) return;
    setCustomer(c);
    announceLeadUpdated(c);
  }, []);

  const lead = useMemo(() => (customer ? customerToLead(customer) : null), [customer]);
  const name = customer?.fullName || [customer?.firstName, customer?.lastName].filter(Boolean).join(" ") || "Unnamed lead";
  const phone = customer?.phone || "";
  const dnd = Boolean(customer?.dndRegistered);
  const callBlocked = !phone ? "No phone number on this lead" : dnd ? "This number is on DND" : customer?.callConsent === false ? "The lead has not agreed to calls" : "";
  const whatsappBlocked = !phone ? "Add a phone number to message this lead." : dnd ? "This number is on DND, so WhatsApp messages are blocked." : customer?.whatsappConsent === false ? "The lead has not agreed to WhatsApp messages. Turn on consent below if they have." : "";
  const followUp = toDate(customer?.followUpAt);
  const overdue = followUp && followUp < new Date();

  const changeStage = async (stage) => {
    if (!customer || stage === customer.stage) return;
    const previous = customer.stage;
    setStageBusy(true);
    setCustomer((c) => ({ ...c, stage }));
    try {
      const c = await customersApi.patch(customer.id, { stage });
      saved(c);
      toast.success(`Stage: ${STAGE_LABEL[stage]}`, {
        action: { label: "Undo", onClick: () => customersApi.patch(customer.id, { stage: previous }).then(saved).catch((e) => toast.error("Could not undo", { description: e?.message })) },
      });
    } catch (e) {
      setCustomer((c) => ({ ...c, stage: previous }));
      toast.error("Stage not changed", { description: e?.message });
    } finally {
      setStageBusy(false);
    }
  };

  const changeOwner = async (staffId) => {
    setOwnerBusy(true);
    try {
      saved(await customersApi.patch(customer.id, { assignedStaffId: staffId }));
      toast.success(`Assigned to ${owners.find((o) => o.id === staffId)?.name || "new owner"}`);
    } catch (e) {
      toast.error("Owner not changed", { description: e?.message });
    } finally {
      setOwnerBusy(false);
    }
  };

  const call = (dial) => {
    if (dial && callBlocked) return toast.error(callBlocked);
    // The drawer announces the update itself; refresh this page's lead and activity.
    openCallOutcomeDrawer(lead, {
      dial,
      sourceLabel: dial ? "Web-initiated call" : "Logged by hand",
      onSaved: () => { setTimelineKey((k) => k + 1); load({ quiet: true }); },
    });
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await customersApi.remove(customer.id);
      toast.success(`${name} deleted`);
      router.push(nav.nextId ? leadHref(nav.nextId) : "/leads/active");
    } catch (e) {
      toast.error("Could not delete the lead", { description: e?.message });
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  if (state === "loading") return <PageSkeleton />;

  if (state !== "ready") {
    const copy = {
      notfound: ["Lead not found", "It may have been deleted, or the link is wrong."],
      denied: ["You can't open this lead", "It is assigned to someone outside your team. Ask your manager for access."],
      error: ["Could not load this lead", error],
    }[state];
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 py-24 text-center">
        <SearchX className="h-10 w-10 text-muted-foreground" aria-hidden />
        <div>
          <h1 className="text-base font-semibold text-foreground">{copy[0]}</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{copy[1]}</p>
        </div>
        <div className="flex gap-2">
          {state === "error" && <Button size="sm" onClick={() => load()}>Retry</Button>}
          <Button asChild size="sm" variant={state === "error" ? "outline" : "default"}><Link href="/leads/active">Back to leads</Link></Button>
        </div>
      </div>
    );
  }

  const ownerName = customer.assignedStaffName || "Unassigned";
  const lastTouch = customer.lastWorkedAt || customer.lastInteraction;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="mx-auto w-full max-w-[1480px] space-y-4 pb-12">
        {/* ── Top bar ── */}
        <nav aria-label="Lead navigation" className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1 text-[13px]">
            <Button asChild variant="ghost" size="sm" className="h-8 gap-1 px-2 text-muted-foreground">
              <Link href="/leads/active"><ArrowLeft className="h-4 w-4" aria-hidden />Leads</Link>
            </Button>
            <span aria-hidden className="text-muted-foreground">/</span>
            <span className="truncate px-1 font-medium text-foreground" aria-current="page">{name}</span>
          </div>
          {nav.index >= 0 && (
            <div className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5">
              <Button variant="ghost" size="sm" className="h-7 gap-0.5 px-2 text-xs" disabled={!nav.prevId}
                onClick={() => router.push(leadHref(nav.prevId))} aria-label="Previous lead (Shift+P)">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden />Prev
              </Button>
              <span className="px-1 text-xs tabular-nums text-muted-foreground">{nav.index + 1} / {nav.total}</span>
              <Button variant="ghost" size="sm" className="h-7 gap-0.5 px-2 text-xs" disabled={!nav.nextId}
                onClick={() => router.push(leadHref(nav.nextId))} aria-label="Next lead (Shift+N)">
                Next<ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          )}
        </nav>

        {/* ── Header ── */}
        <section aria-label="Lead summary" className="rounded-lg border border-border bg-card shadow-panel">
          <div className="flex flex-col gap-4 p-4 md:flex-row md:items-start md:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <Avatar className="h-12 w-12 shrink-0 border border-border">
                <AvatarFallback className="bg-accent text-sm font-semibold text-accent-foreground">{initials(name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-words text-xl font-semibold tracking-tight text-foreground">{name}</h1>
                  <Badge variant="outline" className="font-medium">{STAGE_LABEL[customer.stage] || customer.stage}</Badge>
                  {String(customer.priority || "").toUpperCase() === "HIGH" && <Badge variant="outline" className="border-warning/50 font-medium">High priority</Badge>}
                  {dnd && <Badge variant="destructive">DND</Badge>}
                </div>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted-foreground">
                  {phone && <a href={`tel:${phone}`} className="rounded-sm font-mono text-xs text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{phone}</a>}
                  {customer.company && <><span aria-hidden>·</span><span>{customer.company}</span></>}
                  {customer.preferredLocation && <><span aria-hidden>·</span><span>{customer.preferredLocation}</span></>}
                  <span aria-hidden>·</span><span>{sourceLabel(customer)}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={callBlocked ? 0 : -1} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Button size="sm" className="h-9 gap-1.5" disabled={Boolean(callBlocked)} onClick={() => call(true)}>
                      <Phone className="h-4 w-4" aria-hidden />Call
                    </Button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{callBlocked || `Call ${phone} and log the outcome`}</TooltipContent>
              </Tooltip>
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => call(false)}>
                <PhoneCall className="h-4 w-4" aria-hidden />Log call
              </Button>
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => scrollTo("lead-whatsapp")}>
                <MessageCircle className="h-4 w-4" aria-hidden />WhatsApp
              </Button>
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => scrollTo("lead-tasks")}>
                <CalendarClock className="h-4 w-4" aria-hidden />Follow-up
              </Button>
              <Button size="sm" variant="outline" className="h-9 gap-1.5" onClick={() => setMeetOpen(true)}>
                <Video className="h-4 w-4" aria-hidden />Meet
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="outline" className="h-9 w-9" aria-label="More actions"><MoreHorizontal className="h-4 w-4" aria-hidden /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Lead</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => scrollTo("lead-note")}><StickyNote className="mr-2 h-4 w-4" aria-hidden />Add note</DropdownMenuItem>
                  {(customer.occurrenceCount || 1) > 1 && <DropdownMenuItem onSelect={() => setHistoryOpen(true)}>Every time it came in</DropdownMenuItem>}
                  <PermissionGate action="delete" resource="leads">
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-destructive focus:text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" aria-hidden />Delete lead
                    </DropdownMenuItem>
                  </PermissionGate>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Key facts */}
          <dl className="grid grid-cols-2 border-t border-border sm:grid-cols-4 [&>div]:border-border [&>div]:px-4 [&>div]:py-3 [&>div:nth-child(odd)]:border-r sm:[&>div]:border-r sm:[&>div:last-child]:border-r-0 [&>div:nth-child(-n+2)]:border-b sm:[&>div:nth-child(-n+2)]:border-b-0">
            <div className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Owner</dt>
              <dd className="mt-1">
                {owners && owners.length > 0 ? (
                  <Select value={customer.assignedStaffId ? String(customer.assignedStaffId) : undefined} onValueChange={changeOwner} disabled={ownerBusy}>
                    <SelectTrigger className="h-8 w-full max-w-[220px] text-[13px]" aria-label="Lead owner"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                    <SelectContent>
                      {customer.assignedStaffId && !owners.some((o) => o.id === String(customer.assignedStaffId)) && (
                        <SelectItem value={String(customer.assignedStaffId)} disabled>{ownerName}</SelectItem>
                      )}
                      {owners.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="text-[13px] font-medium text-foreground">{ownerName}</span>
                )}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Next follow-up</dt>
              <dd className={cn("mt-1 text-[13px] font-medium", overdue ? "text-destructive" : "text-foreground")}>
                {followUp ? <span title={stamp(followUp)}>{overdue ? `Overdue · ${ago(followUp)}` : `${stamp(followUp, "EEE dd MMM, h:mm a")}`}</span> : <span className="text-muted-foreground">Not planned</span>}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Last call</dt>
              <dd className="mt-1 text-[13px] text-foreground">
                {customer.lastCallOutcome ? <>{customer.lastCallOutcome}{lastTouch && <span className="text-muted-foreground"> · {ago(lastTouch)}</span>}</> : <span className="text-muted-foreground">Not called yet</span>}
                <span className="block text-[11px] text-muted-foreground tabular-nums">{customer.totalCalls || 0} call{customer.totalCalls === 1 ? "" : "s"}</span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Deal value</dt>
              <dd className="mt-1 text-[13px] font-medium tabular-nums text-foreground">
                {formatMoney(customer.totalValue) || <span className="font-normal text-muted-foreground">Not set</span>}
                <span className="block text-[11px] font-normal text-muted-foreground">Added {ago(customer.createdAt)}</span>
              </dd>
            </div>
          </dl>

          <div className="border-t border-border p-4">
            <StageBar stage={customer.stage} onChange={changeStage} busy={stageBusy} />
          </div>
        </section>

        {/* ── Body ── */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[300px_minmax(0,1fr)_340px]">
          {/* Right: what to do next */}
          <div className="order-1 space-y-4 lg:order-2 lg:row-span-2 xl:order-3 xl:row-span-1">
            <div id="lead-tasks" className="scroll-mt-4"><LeadTasksCard customerId={customer.id} defaultTitle={name} /></div>
            <div id="lead-whatsapp" className="scroll-mt-4"><LeadWhatsAppCard customerId={customer.id} blockedReason={whatsappBlocked} /></div>
            <LeadConversionsCard customerId={String(customer.id)} />
            <LeadDocumentsCard customerId={customer.id} leadName={name} />
          </div>

          {/* Centre: conversation and history */}
          <div className="order-2 min-w-0 space-y-4 lg:order-1 xl:order-2">
            <WebsiteChatPanel leadId={customer.id} />
            <div id="lead-note" className="scroll-mt-4"><NoteComposer customerId={customer.id} onAdded={() => setTimelineKey((k) => k + 1)} /></div>
            <LeadTimeline customerId={customer.id} refreshKey={timelineKey} />
          </div>

          {/* Left: who they are */}
          <div className="order-3 min-w-0 space-y-4 xl:order-1">
            <LeadProfileCard key={`${customer.id}-${customer.updatedAt}`} customer={customer} onSaved={saved} />
            <LeadCustomFieldsCard customer={customer} onSaved={saved} />
            <LeadSourceCard customer={customer} onShowHistory={() => setHistoryOpen(true)} />
            <ConsentCard customer={customer} onSaved={saved} />
          </div>
        </div>

        <AlertDialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
              <AlertDialogDescription>The lead and its activity leave every list and report. An admin can restore it from the database only.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Keep lead</AlertDialogCancel>
              <AlertDialogAction onClick={(e) => { e.preventDefault(); remove(); }} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {deleting ? "Deleting…" : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <LeadAttributionsModal customerId={customer.id} leadName={name} open={historyOpen} onOpenChange={setHistoryOpen} occurrenceCount={customer.occurrenceCount || 1} />
        <GoogleMeetDialog
          open={meetOpen}
          onOpenChange={setMeetOpen}
          customer={customer}
          onCreated={() => { setTimelineKey((k) => k + 1); load({ quiet: true }); announceLeadUpdated({ id: customer.id }); }}
        />
      </div>
    </TooltipProvider>
  );
}
