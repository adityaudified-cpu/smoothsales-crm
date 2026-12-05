"use client";

import { useMemo, useState } from "react";
import { Copy, Globe, ListPlus, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { customersApi } from "@/lib/api/customers";
import { Field, Panel, formatMoney, parseCustomFields, sourceLabel, stamp } from "./lead-detail-ui";

const PRIORITIES = [
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];
const digits = (v) => String(v || "").replace(/\D/g, "");
const numberOrBlank = (v) => (v == null ? "" : String(v));

function copy(text, label) {
  if (!text) return;
  navigator.clipboard?.writeText(text).then(() => toast.success(`${label} copied`), () => toast.error("Copy is blocked in this browser"));
}

function CopyButton({ value, label }) {
  if (!value) return null;
  return (
    <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0 text-muted-foreground" onClick={() => copy(value, label)} aria-label={`Copy ${label.toLowerCase()}`}>
      <Copy className="h-3.5 w-3.5" aria-hidden />
    </Button>
  );
}

function formFrom(c) {
  return {
    name: c.fullName || [c.firstName, c.lastName].filter(Boolean).join(" "),
    phone: c.phone || "",
    alternatePhone: c.alternatePhone || "",
    email: c.email || "",
    company: c.company || "",
    preferredLocation: c.preferredLocation || "",
    propertyInterest: c.propertyInterest || "",
    budgetMin: numberOrBlank(c.budgetMin),
    budgetMax: numberOrBlank(c.budgetMax),
    totalValue: numberOrBlank(c.totalValue),
    priority: c.priority || "",
  };
}

/** Contact and requirement of the lead, editable in place. */
export function LeadProfileCard({ customer, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => formFrom(customer));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const start = () => { setForm(formFrom(customer)); setError(""); setEditing(true); };

  const save = async (event) => {
    event.preventDefault();
    const before = formFrom(customer);
    const name = form.name.trim();
    if (name.length < 2) return setError("Enter the lead's name");
    if (form.phone.trim() && digits(form.phone).length < 10) return setError("Enter a valid phone number (10 digits or with country code)");
    if (form.alternatePhone.trim() && digits(form.alternatePhone).length < 10) return setError("Enter a valid alternate phone number");
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Enter a valid email");
    const min = form.budgetMin === "" ? null : Number(form.budgetMin);
    const max = form.budgetMax === "" ? null : Number(form.budgetMax);
    if ([min, max].some((n) => n != null && (!Number.isFinite(n) || n < 0))) return setError("Budget must be a positive amount");
    if (min != null && max != null && min > max) return setError("Minimum budget is more than the maximum");
    const value = form.totalValue === "" ? null : Number(form.totalValue);
    if (value != null && (!Number.isFinite(value) || value < 0)) return setError("Deal value must be a positive amount");

    const patch = {};
    if (name !== before.name.trim()) {
      const [first, ...rest] = name.split(/\s+/);
      patch.firstName = first;
      patch.lastName = rest.join(" ");
    }
    if (form.phone.trim() !== before.phone && form.phone.trim()) patch.phone = form.phone.trim();
    if (form.alternatePhone.trim() !== before.alternatePhone) patch.alternatePhone = form.alternatePhone.trim();
    if (form.email.trim() !== before.email) patch.email = form.email.trim();
    if (form.company.trim() !== before.company) patch.company = form.company.trim();
    if (form.preferredLocation.trim() !== before.preferredLocation) patch.preferredLocation = form.preferredLocation.trim();
    if (form.propertyInterest.trim() !== before.propertyInterest) patch.propertyInterest = form.propertyInterest.trim();
    if (form.budgetMin !== before.budgetMin) patch.budgetMin = min ?? -1;
    if (form.budgetMax !== before.budgetMax) patch.budgetMax = max ?? -1;
    if (form.totalValue !== before.totalValue && value != null) patch.totalValue = value;
    if (form.priority !== before.priority && form.priority) patch.priority = form.priority;

    if (!Object.keys(patch).length) { setEditing(false); return; }
    setSaving(true);
    setError("");
    try {
      const saved = await customersApi.patch(customer.id, patch);
      onSaved(saved);
      setEditing(false);
      toast.success("Lead updated");
    } catch (e) {
      setError(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const budget = [formatMoney(customer.budgetMin), formatMoney(customer.budgetMax)].filter(Boolean).join(" – ") || customer.budget;

  return (
    <Panel
      title="Contact & requirement"
      icon={UserRound}
      action={!editing && (
        <Button size="sm" variant="ghost" onClick={start} className="-mr-2 h-8 gap-1 text-xs">
          <Pencil className="h-3.5 w-3.5" aria-hidden />Edit
        </Button>
      )}
    >
      {!editing ? (
        <dl className="divide-y divide-border/60">
          <Field label="Phone" mono>
            {customer.phone && (
              <span className="flex items-center justify-between gap-1">
                <a href={`tel:${customer.phone}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{customer.phone}</a>
                <CopyButton value={customer.phone} label="Phone" />
              </span>
            )}
          </Field>
          {customer.alternatePhone && <Field label="Alternate phone" mono>{customer.alternatePhone}</Field>}
          <Field label="Email">
            {customer.email && (
              <span className="flex items-center justify-between gap-1">
                <a href={`mailto:${customer.email}`} className="min-w-0 break-all rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{customer.email}</a>
                <CopyButton value={customer.email} label="Email" />
              </span>
            )}
          </Field>
          <Field label="Company">{customer.company}</Field>
          <Field label="City">{customer.preferredLocation}</Field>
          <Field label="Interested in">{customer.propertyInterest}</Field>
          <Field label="Budget">{budget}</Field>
          <Field label="Deal value">{formatMoney(customer.totalValue)}</Field>
          <Field label="Priority">{PRIORITIES.find((p) => p.value === String(customer.priority || "").toUpperCase())?.label}</Field>
        </dl>
      ) : (
        <form onSubmit={save} className="space-y-3" noValidate>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Text id="pf-name" label="Name" value={form.name} onChange={set("name")} required className="sm:col-span-2 lg:col-span-1 xl:col-span-2" />
            <Text id="pf-phone" label="Phone" value={form.phone} onChange={set("phone")} inputMode="tel" mono />
            <Text id="pf-alt" label="Alternate phone" value={form.alternatePhone} onChange={set("alternatePhone")} inputMode="tel" mono />
            <Text id="pf-email" label="Email" value={form.email} onChange={set("email")} type="email" className="sm:col-span-2 lg:col-span-1 xl:col-span-2" />
            <Text id="pf-company" label="Company" value={form.company} onChange={set("company")} />
            <Text id="pf-city" label="City" value={form.preferredLocation} onChange={set("preferredLocation")} />
            <Text id="pf-interest" label="Interested in" value={form.propertyInterest} onChange={set("propertyInterest")} className="sm:col-span-2 lg:col-span-1 xl:col-span-2" />
            <Text id="pf-bmin" label="Budget from (₹)" value={form.budgetMin} onChange={set("budgetMin")} inputMode="numeric" type="number" min="0" />
            <Text id="pf-bmax" label="Budget up to (₹)" value={form.budgetMax} onChange={set("budgetMax")} inputMode="numeric" type="number" min="0" />
            <Text id="pf-value" label="Deal value (₹)" value={form.totalValue} onChange={set("totalValue")} inputMode="numeric" type="number" min="0" />
            <div className="space-y-1">
              <Label htmlFor="pf-priority" className="text-xs">Priority</Label>
              <Select value={form.priority || undefined} onValueChange={(priority) => setForm((f) => ({ ...f, priority }))}>
                <SelectTrigger id="pf-priority" className="h-9 text-[13px]"><SelectValue placeholder="Not set" /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setEditing(false)}>Cancel</Button>
            <Button type="submit" size="sm" className="h-8" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      )}
    </Panel>
  );
}

function Text({ id, label, className, mono, ...props }) {
  return (
    <div className={`space-y-1 ${className || ""}`}>
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Input id={id} className={`h-9 text-[13px] ${mono ? "font-mono" : ""}`} {...props} />
    </div>
  );
}

/** Answers and extra details the lead came with (form questions, imports) plus any the team adds. */
export function LeadCustomFieldsCard({ customer, onSaved }) {
  const fields = useMemo(() => parseCustomFields(customer.customFieldsJson), [customer.customFieldsJson]);
  const entries = Object.entries(fields);
  const [editing, setEditing] = useState(null); // { key, value, original } | null
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event) => {
    event.preventDefault();
    const key = editing.key.trim();
    if (!key) return setError("Give the field a name");
    if (key.length > 100) return setError("Field names can be at most 100 characters");
    if (!editing.value.trim()) return setError("Enter a value");
    if (key !== editing.original && Object.prototype.hasOwnProperty.call(fields, key)) return setError(`"${key}" already exists`);
    const changes = { [key]: editing.value.trim() };
    if (editing.original && editing.original !== key) changes[editing.original] = "";
    setSaving(true);
    setError("");
    try {
      onSaved(await customersApi.patch(customer.id, { customFields: changes }));
      setEditing(null);
      toast.success("Saved");
    } catch (e) {
      setError(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (key) => {
    try {
      onSaved(await customersApi.patch(customer.id, { customFields: { [key]: "" } }));
      toast.success(`"${key}" removed`);
    } catch (e) {
      toast.error("Could not remove it", { description: e?.message });
    }
  };

  return (
    <Panel
      title="More details"
      icon={ListPlus}
      action={!editing && (
        <Button size="sm" variant="ghost" onClick={() => { setError(""); setEditing({ key: "", value: "", original: null }); }} className="-mr-2 h-8 gap-1 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden />Add
        </Button>
      )}
    >
      {editing && (
        <form onSubmit={save} className="mb-3 space-y-2 rounded-md border border-border bg-muted/30 p-3" noValidate>
          <Text id="cf-key" label="Field" value={editing.key} maxLength={100} onChange={(e) => setEditing((x) => ({ ...x, key: e.target.value }))} placeholder="e.g. Preferred floor" />
          <Text id="cf-value" label="Value" value={editing.value} maxLength={2000} onChange={(e) => setEditing((x) => ({ ...x, value: e.target.value }))} />
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" size="sm" className="h-8" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </div>
        </form>
      )}
      {entries.length === 0 && !editing ? (
        <p className="text-[13px] text-muted-foreground">Answers from lead forms and any extra details you add appear here.</p>
      ) : (
        <dl className="divide-y divide-border/60">
          {entries.map(([key, value]) => (
            <div key={key} className="group grid grid-cols-[minmax(96px,40%)_1fr_auto] items-baseline gap-2 py-1.5">
              <dt className="break-words text-[13px] text-muted-foreground">{key}</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words text-[13px] text-foreground">{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd>
              <div className="flex opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Edit ${key}`}
                  onClick={() => { setError(""); setEditing({ key, value: typeof value === "object" ? JSON.stringify(value) : String(value), original: key }); }}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" aria-label={`Remove ${key}`} onClick={() => remove(key)}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </div>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

/** Where the lead came from: channel, campaign, form and the ad click IDs used for conversions. */
export function LeadSourceCard({ customer, onShowHistory }) {
  const rows = [
    ["Channel", sourceLabel(customer)],
    ["Platform", customer.sourcePlatform || customer.metaPlatform],
    ["Campaign", customer.campaignName || customer.utmCampaign],
    ["Ad", customer.adName],
    ["Form", customer.formName],
    ["Page", customer.pageName],
    ["UTM source / medium", [customer.utmSource, customer.utmMedium].filter(Boolean).join(" / ")],
    ["UTM term", customer.utmTerm],
    ["UTM content", customer.utmContent],
    ["Landing page", customer.landingPage],
    ["Referrer", customer.referrer],
  ].filter(([, v]) => v);
  const ids = [
    ["Google click ID", customer.gclid],
    ["gbraid", customer.gbraid],
    ["wbraid", customer.wbraid],
    ["Meta click ID", customer.fbc],
    ["Meta browser ID", customer.fbp],
    ["Meta lead ID", customer.metaLeadgenId],
  ].filter(([, v]) => v);
  const times = customer.occurrenceCount || 1;

  return (
    <Panel
      title="Source"
      icon={Globe}
      action={times > 1 && (
        <Button size="sm" variant="ghost" onClick={onShowHistory} className="-mr-2 h-8 text-xs">Came in {times} times</Button>
      )}
    >
      <dl className="divide-y divide-border/60">
        {rows.map(([label, value]) => (
          <Field key={label} label={label}>
            {/^https?:\/\//.test(value)
              ? <a href={value} target="_blank" rel="noopener noreferrer" className="break-all rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{value}</a>
              : value}
          </Field>
        ))}
        <Field label="Created">{stamp(customer.createdAt)}</Field>
      </dl>
      {ids.length > 0 && (
        <details className="mt-2 rounded-md border border-border">
          <summary className="cursor-pointer select-none rounded-md px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Ad click IDs ({ids.length})
          </summary>
          <dl className="divide-y divide-border/60 px-3 pb-2">
            {ids.map(([label, value]) => <Field key={label} label={label} mono>{value}</Field>)}
          </dl>
        </details>
      )}
      {times > 1 && (
        <Button size="sm" variant="outline" onClick={onShowHistory} className="mt-3 h-8 w-full text-xs">See every time this lead came in</Button>
      )}
    </Panel>
  );
}
