"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ExternalLink, Pause, Play, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { websiteCaptureApi } from "@/lib/api/integrations";
import { cn } from "@/lib/utils";
import { Confirm, Empty, LoadError, Rows, Saving, Status, ago, when } from "./shared";

export const TARGET_GROUPS = [
  ["Contact", [["name", "Full name"], ["firstName", "First name"], ["lastName", "Last name"], ["phone", "Phone"], ["email", "Email"]]],
  ["Lead details", [["city", "City / location"], ["company", "Company"], ["message", "Message / notes"], ["budget", "Budget"]]],
  ["Tracking", [["utm_source", "UTM source"], ["utm_medium", "UTM medium"], ["utm_campaign", "UTM campaign"], ["utm_term", "UTM term"], ["utm_content", "UTM content"], ["gclid", "Google click ID"]]],
  ["Other", [["custom", "Custom field"], ["ignore", "Don't import"]]],
];
const TARGET_LABEL = Object.fromEntries(TARGET_GROUPS.flatMap(([, list]) => list));
const MULTI = new Set(["custom", "ignore"]);

export const FORM_STATUS = {
  DETECTED: ["warning", "Needs mapping"],
  ACTIVE: ["success", "Creating leads"],
  PAUSED: ["muted", "Paused"],
  IGNORED: ["muted", "Not a lead form"],
};

const SUB_STATUS = {
  PENDING: ["warning", "Waiting for mapping"],
  QUEUED: ["info", "Creating lead"],
  LEAD_CREATED: ["success", "New lead"],
  LEAD_UPDATED: ["success", "Existing lead updated"],
  SKIPPED: ["muted", "Form paused"],
  REJECTED: ["destructive", "Not a lead"],
  FAILED: ["warning", "Will retry"],
};

export function pathOf(url) {
  if (!url) return "";
  try { const u = new URL(url); return u.pathname + (u.search ? u.search.slice(0, 40) : ""); } catch { return url; }
}

/** Submissions of one form, newest first, with retry for the ones that did not become leads. */
function Submissions({ form, mapping }) {
  const [state, setState] = useState("loading");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const [retrying, setRetrying] = useState(null);

  const load = useCallback(async (p = 0) => {
    try {
      const r = await websiteCaptureApi.listSubmissions(form.id, { page: p, size: 25 });
      setItems((prev) => (p === 0 ? r.items : [...prev, ...r.items]));
      setTotal(r.total);
      setPage(p);
      setState("ready");
    } catch {
      setState((s) => (s === "ready" ? s : "error"));
    }
  }, [form.id]);
  useEffect(() => { load(0); }, [load]);

  const keyOf = (target) => Object.keys(mapping).find((k) => mapping[k] === target);
  const summary = (v) => {
    const name = v[keyOf("name")] || [v[keyOf("firstName")], v[keyOf("lastName")]].filter(Boolean).join(" ");
    return [name, v[keyOf("phone")], v[keyOf("email")]].filter(Boolean).join(", ") || Object.values(v).filter(Boolean).slice(0, 2).join(", ");
  };

  const retry = async (s) => {
    setRetrying(s.id);
    try {
      const r = await websiteCaptureApi.retrySubmission(s.id);
      setItems((list) => list.map((x) => (x.id === s.id ? r : x)));
      const [, label] = SUB_STATUS[r.status] || [];
      if (r.status === "LEAD_CREATED" || r.status === "LEAD_UPDATED") toast.success(label);
      else toast.error(r.error || label || "Not created");
    } catch (e) {
      toast.error(e?.message || "Could not process it");
    } finally {
      setRetrying(null);
    }
  };

  if (state === "loading") return <Rows count={5} />;
  if (state === "error") return <LoadError message="Could not load submissions." onRetry={() => load(0)} />;
  if (items.length === 0) return <Empty>No submissions kept for this form.</Empty>;

  return (
    <div className="space-y-2">
      <ul className="divide-y divide-border rounded-lg border border-border">
        {items.map((s) => {
          const [tone, label] = SUB_STATUS[s.status] || ["muted", s.status];
          const expanded = open === s.id;
          return (
            <li key={s.id} className="px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button type="button" onClick={() => setOpen(expanded ? null : s.id)} aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", expanded && "rotate-180")} aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-foreground">{summary(s.values) || "(no values)"}</span>
                    <span className="block truncate text-xs text-muted-foreground">{ago(s.createdAt)} · {pathOf(s.pageUrl)}</span>
                  </span>
                </button>
                <Status tone={tone}>{label}</Status>
                {s.leadId && (
                  <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs"><Link href={`/leads/active/${s.leadId}`}><ExternalLink /> Lead</Link></Button>
                )}
                {!s.leadId && form.status === "ACTIVE" && ["FAILED", "REJECTED", "PENDING", "SKIPPED"].includes(s.status) && (
                  <Button variant="outline" size="sm" className="h-7 px-2 text-xs" disabled={retrying === s.id} onClick={() => retry(s)}>
                    {retrying === s.id ? <Saving on /> : <RotateCw />} Create lead
                  </Button>
                )}
              </div>
              {expanded && (
                <div className="mt-2 space-y-2 pl-6">
                  {s.error && <p className="text-xs text-destructive">{s.error}</p>}
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-[minmax(0,10rem)_1fr]">
                    {Object.entries(s.values).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="truncate font-mono text-muted-foreground" title={k}>{k}</dt>
                        <dd className="break-words text-foreground">{v || "—"}</dd>
                      </div>
                    ))}
                    {Object.entries(s.attribution || {}).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="truncate font-mono text-muted-foreground">{k}</dt>
                        <dd className="break-all text-muted-foreground">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="text-2xs text-muted-foreground">Received {when(s.createdAt)}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {items.length < total && (
        <Button variant="outline" size="sm" className="w-full" onClick={() => load(page + 1)}>Show older ({total - items.length} more)</Button>
      )}
    </div>
  );
}

/**
 * Side panel for one detected form: name it, map each field to a lead field, switch it on,
 * and see what was submitted. Nothing becomes a lead until the form is switched on.
 */
export function FormMappingSheet({ formId, onClose, onChanged }) {
  const [state, setState] = useState("loading");
  const [form, setForm] = useState(null);
  const [name, setName] = useState("");
  const [mapping, setMapping] = useState({});
  const [busy, setBusy] = useState(null);
  const [tab, setTab] = useState("map");

  const load = useCallback(async () => {
    try {
      const f = await websiteCaptureApi.getForm(formId);
      setForm(f);
      setName(f.name);
      setMapping(Object.fromEntries(f.fields.map((x) => [x.key, x.target])));
      setState("ready");
    } catch {
      setState("error");
    }
  }, [formId]);
  useEffect(() => { if (formId) { setState("loading"); setTab("map"); load(); } }, [formId, load]);

  const used = useMemo(() => {
    const count = {};
    Object.values(mapping).forEach((t) => { if (!MULTI.has(t)) count[t] = (count[t] || 0) + 1; });
    return count;
  }, [mapping]);
  const duplicates = Object.keys(used).filter((t) => used[t] > 1);
  const hasContact = Object.values(mapping).some((t) => t === "phone" || t === "email");
  const dirty = form && (name !== form.name || form.fields.some((f) => mapping[f.key] !== f.target));

  const save = async (status, message) => {
    setBusy(status || "save");
    try {
      const body = { name: name.trim() || form.name, mapping };
      if (status) body.status = status;
      const f = await websiteCaptureApi.updateForm(form.id, body);
      setForm(f);
      setName(f.name);
      setMapping(Object.fromEntries(f.fields.map((x) => [x.key, x.target])));
      toast.success(message || "Mapping saved");
      onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setBusy(null);
    }
  };

  const importWaiting = async () => {
    setBusy("import");
    try {
      const r = await websiteCaptureApi.importWaiting(form.id);
      toast.success(`Creating leads from ${r.queued} earlier submissions`);
      await load();
      onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not create them");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    await websiteCaptureApi.deleteForm(form.id);
    toast.success("Form removed");
    onChanged?.();
    onClose();
  };

  const [tone, label] = form ? FORM_STATUS[form.status] || ["muted", form.status] : ["muted", ""];
  const canSave = !duplicates.length && !busy;

  return (
    <Sheet open={!!formId} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="space-y-1 border-b border-border px-5 py-4 text-left">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pr-8">
            <SheetTitle className="text-base">{form?.name || "Form"}</SheetTitle>
            {form && <Status tone={tone}>{label}</Status>}
          </div>
          <SheetDescription className="text-xs">
            {form ? <>Found on <span className="font-mono">{pathOf(form.lastPageUrl || form.firstPageUrl) || "/"}</span> · {form.submissionCount} submissions · {form.leadCount} leads</> : "Loading"}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {state === "loading" && <Rows count={6} />}
          {state === "error" && <LoadError message="Could not load this form." onRetry={load} />}
          {state === "ready" && form && (
            <Tabs value={tab} onValueChange={setTab} className="space-y-4">
              <TabsList>
                <TabsTrigger value="map">Field mapping</TabsTrigger>
                <TabsTrigger value="subs">Submissions</TabsTrigger>
              </TabsList>

              <TabsContent value="map" className="space-y-4">
                {form.status === "ACTIVE" && form.waitingCount > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3" role="status">
                    <p className="text-sm text-foreground">{form.waitingCount} submissions arrived before this form was on.</p>
                    <Button size="sm" onClick={importWaiting} disabled={!!busy}><Saving on={busy === "import"} /> Create {form.waitingCount} leads</Button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="wf-name" className="text-xs">Form name in the CRM</Label>
                  <Input id="wf-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} className="h-8 text-sm" />
                  <p className="text-xs text-muted-foreground">Leads show it as their source, for example “{name || form.name}”.</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">Match each field to a lead field</p>
                    <p className="text-xs text-muted-foreground">Sample from the latest submission</p>
                  </div>
                  {form.fields.length === 0 ? <Empty>No fields recorded yet.</Empty> : (
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {form.fields.map((f) => {
                        const target = mapping[f.key] || "custom";
                        const clash = !MULTI.has(target) && used[target] > 1;
                        return (
                          <li key={f.key} className="grid grid-cols-1 items-center gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_12rem]">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground" title={f.label}>{f.label}</p>
                              <p className="truncate text-xs text-muted-foreground">
                                <span className="font-mono">{f.key}</span>
                                {f.sample ? <> · <span title={f.sample}>{f.sample}</span></> : f.type === "hidden" ? " · hidden field" : ""}
                              </p>
                            </div>
                            <div>
                              <Select value={target} onValueChange={(v) => setMapping((m) => ({ ...m, [f.key]: v }))}>
                                <SelectTrigger className={cn("h-8 text-xs", clash && "border-destructive")} aria-label={`Lead field for ${f.label}`} aria-invalid={clash || undefined}>
                                  <SelectValue>{TARGET_LABEL[target] || target}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {TARGET_GROUPS.map(([group, list], gi) => (
                                    <SelectGroup key={group}>
                                      {gi > 0 && <SelectSeparator />}
                                      <SelectLabel className="text-2xs text-muted-foreground">{group}</SelectLabel>
                                      {list.map(([v, l]) => <SelectItem key={v} value={v} className="text-xs">{l}</SelectItem>)}
                                    </SelectGroup>
                                  ))}
                                </SelectContent>
                              </Select>
                              {clash && <p className="mt-1 text-2xs text-destructive">Used by another field</p>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {hasContact ? "Custom fields are saved on the lead under the field’s label. UTM tags and ad click IDs are captured automatically." : "Map a field to Phone or Email. A lead needs at least one of them."}
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="subs">
                <Submissions form={form} mapping={mapping} />
              </TabsContent>
            </Tabs>
          )}
        </div>

        {state === "ready" && form && (
          <SheetFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 sm:justify-between sm:space-x-0">
            <div className="flex items-center gap-1">
              <Confirm trigger={<Button variant="ghost" size="sm" className="text-muted-foreground" disabled={!!busy}><Trash2 /> Remove</Button>}
                title="Remove this form?" action="Remove" onConfirm={remove}
                description="Its mapping and kept submissions are deleted. Leads already created stay. If the form is submitted again it shows up as new." />
              {form.status !== "IGNORED" ? (
                <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={!!busy} onClick={() => save("IGNORED", "Marked as not a lead form")}>Not a lead form</Button>
              ) : (
                <Button variant="ghost" size="sm" disabled={!!busy} onClick={() => save("DETECTED", "Form restored")}>Restore</Button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {form.status === "ACTIVE" && (
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => save("PAUSED", "Form paused. Submissions are kept without creating leads.")}>
                  {busy === "PAUSED" ? <Saving on /> : <Pause />} Pause
                </Button>
              )}
              {form.status === "ACTIVE" ? (
                <Button size="sm" disabled={!canSave || !dirty || !hasContact} onClick={() => save(null)}><Saving on={busy === "save"} /> Save mapping</Button>
              ) : (
                <>
                  {form.status !== "IGNORED" && <Button variant="outline" size="sm" disabled={!canSave || !dirty} onClick={() => save(null)}><Saving on={busy === "save"} /> Save</Button>}
                  <Button size="sm" disabled={!canSave || !hasContact} onClick={() => save("ACTIVE", "Form is on. New submissions become leads.")}>
                    {busy === "ACTIVE" ? <Saving on /> : <Play />} {form.status === "PAUSED" ? "Save and resume" : "Save and start capturing"}
                  </Button>
                </>
              )}
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
