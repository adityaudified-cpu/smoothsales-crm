"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { settingsApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { hasPermission } from "@/lib/auth/permissions";

const TIMEZONES = [
  "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Kathmandu", "Asia/Dhaka", "Asia/Riyadh",
  "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Los_Angeles",
  "Australia/Sydney", "Africa/Nairobi", "UTC",
];
const CURRENCIES = ["INR", "USD", "AED", "EUR", "GBP", "SGD", "AUD", "SAR", "NPR", "BDT"];

const FIELDS = ["companyName", "timezone", "currency", "autoAssignLeads", "enforce2faGlobal", "hierarchyMode"];

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-b border-border py-6 last:border-b-0 md:grid-cols-[minmax(0,16rem)_1fr] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function ToggleRow({ id, label, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-md border border-border p-3">
      <div>
        <Label htmlFor={id} className="text-sm font-medium text-foreground">{label}</Label>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={Boolean(checked)} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

export default function SettingsPage() {
  const { user } = useAuth();
  const canEdit = hasPermission(user, "SETTINGS_EDIT");
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const retryCountRef = useRef(0);

  const load = useCallback(async ({ reset = false } = {}) => {
    if (reset) retryCountRef.current = 0;
    if (retryCountRef.current >= 3) return;
    setError(null);
    try {
      const data = await settingsApi.getTenant();
      retryCountRef.current = 0;
      setSaved(data);
      setForm(data);
    } catch (err) {
      retryCountRef.current += 1;
      setError(err?.message || "Could not load settings");
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const dirty = useMemo(() => form && saved && FIELDS.some((f) => form[f] !== saved[f]), [form, saved]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e) => {
    e?.preventDefault();
    if (!form.companyName?.trim()) { toast.error("Company name is required"); return; }
    setSaving(true);
    try {
      const body = Object.fromEntries(FIELDS.filter((f) => form[f] !== saved[f]).map((f) => [f, form[f]]));
      const data = await settingsApi.updateTenant(body);
      setSaved(data);
      setForm(data);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err?.message || "Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Workspace profile, region and lead handling"
        actions={
          canEdit && form && (
            <>
              {dirty && <Button variant="ghost" size="sm" onClick={() => setForm(saved)} disabled={saving}>Discard</Button>}
              <Button size="sm" onClick={save} disabled={!dirty || saving}>{saving ? "Saving…" : "Save changes"}</Button>
            </>
          )
        }
      />

      <SettingsNav />

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
          <p className="flex-1 text-sm text-foreground">{error}</p>
          <Button size="sm" variant="outline" onClick={() => load({ reset: true })}>Try again</Button>
        </div>
      ) : !form ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading settings">
          <Skeleton className="h-28 rounded-lg" /><Skeleton className="h-28 rounded-lg" /><Skeleton className="h-28 rounded-lg" />
        </div>
      ) : (
        <form onSubmit={save} className="rounded-lg border border-border bg-card px-4 md:px-6">
          {!canEdit && (
            <p className="border-b border-border py-3 text-sm text-muted-foreground">You can view these settings. Ask an admin to change them.</p>
          )}
          <Section title="Workspace" description="Shown to your team and on exported reports.">
            <div className="space-y-1.5">
              <Label htmlFor="companyName">Company name</Label>
              <Input id="companyName" value={form.companyName || ""} maxLength={150} onChange={(e) => set("companyName")(e.target.value)} disabled={!canEdit} className="max-w-md" />
            </div>
          </Section>

          <Section title="Region" description="Sets when a day starts for dashboards and follow-ups, and how deal values are shown.">
            <div className="grid max-w-md gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Time zone</Label>
                <Select value={form.timezone} onValueChange={set("timezone")} disabled={!canEdit}>
                  <SelectTrigger id="timezone"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[...new Set([form.timezone, ...TIMEZONES])].filter(Boolean).map((tz) => <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency</Label>
                <Select value={form.currency} onValueChange={set("currency")} disabled={!canEdit}>
                  <SelectTrigger id="currency"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[...new Set([form.currency, ...CURRENCIES])].filter(Boolean).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Section>

          <Section title="Leads and team" description="How new leads reach people, and who managers can see.">
            <ToggleRow
              id="autoAssignLeads"
              label="Assign new leads automatically"
              description="Leads from forms, ads and portals go to the next available rep. Off: they wait in Unassigned."
              checked={form.autoAssignLeads}
              onChange={set("autoAssignLeads")}
              disabled={!canEdit}
            />
            <ToggleRow
              id="hierarchyMode"
              label="Managers see only their reporting line"
              description="Off: every manager sees every lead in the workspace."
              checked={form.hierarchyMode === "HIERARCHICAL"}
              onChange={(on) => set("hierarchyMode")(on ? "HIERARCHICAL" : "FLAT")}
              disabled={!canEdit}
            />
          </Section>

          <Section title="Security" description="Applies at each person's next sign-in.">
            <ToggleRow
              id="enforce2faGlobal"
              label="Require a sign-in code for everyone"
              description="A one-time code is emailed at each sign-in, in addition to the password."
              checked={form.enforce2faGlobal}
              onChange={set("enforce2faGlobal")}
              disabled={!canEdit}
            />
          </Section>
        </form>
      )}
    </div>
  );
}
