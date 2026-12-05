"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { whatsappAccountsApi, whatsappInboxApi } from "@/lib/api/whatsapp";
import { useAuth } from "@/lib/auth/auth-context";
import { ROLES } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import { useWaAccounts } from "../wa-accounts-context";

const QUALITY_TONE = { GREEN: "text-success", YELLOW: "text-warning", RED: "text-destructive" };

function Section({ title, description, children }) {
  return (
    <section className="grid gap-4 border-b border-border py-6 last:border-b-0 md:grid-cols-[minmax(0,16rem)_1fr] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

export default function WhatsAppSettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const { accounts, isLoading: accountsLoading, error: accountsError, refreshAccounts } = useWaAccounts();
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState(null);
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [savingAccount, setSavingAccount] = useState(null);

  const load = async () => {
    setError(null);
    try {
      setSettings(await whatsappInboxApi.settings());
    } catch (err) {
      setError(err?.message || "Could not load WhatsApp settings");
    }
  };
  useEffect(() => { load(); }, []);

  const setWorkspaceAutoLead = async (value) => {
    setSavingWorkspace(true);
    const previous = settings;
    setSettings((s) => ({ ...s, inboundAutoLead: value }));
    try {
      setSettings(await whatsappInboxApi.updateSettings({ inboundAutoLead: value }));
      toast.success(value ? "New chats now become leads automatically" : "New chats now wait in To review");
    } catch (err) {
      setSettings(previous);
      toast.error(err?.message || "Could not save");
    } finally {
      setSavingWorkspace(false);
    }
  };

  const setAccountAutoLead = async (account, value) => {
    setSavingAccount(account.id);
    try {
      await whatsappAccountsApi.setAutoLead(account.id, value);
      await refreshAccounts?.();
      toast.success(`${account.label}: ${value ? "auto-lead on" : "chats go to To review"}`);
    } catch (err) {
      toast.error(err?.message || "Could not save");
    } finally {
      setSavingAccount(null);
    }
  };

  const pacing = settings?.qrPacing;

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
        <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
        <p className="flex-1 text-sm text-foreground">{error}</p>
        <Button size="sm" variant="outline" onClick={load}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">WhatsApp settings</h1>
        <p className="text-sm text-muted-foreground">How new chats become leads, and the sending limits applied to each number</p>
      </div>

      {!settings ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading settings"><Skeleton className="h-28 rounded-lg" /><Skeleton className="h-40 rounded-lg" /></div>
      ) : (
        <div className="rounded-lg border border-border bg-card px-4 md:px-6">
          {!isAdmin && (
            <p className="border-b border-border py-3 text-sm text-muted-foreground">Only admins can change these settings.</p>
          )}

          <Section
            title="New conversations"
            description="When someone not in your CRM messages you, either create a lead right away or hold the chat in To review until a person accepts it."
          >
            <div className="flex items-start justify-between gap-4 rounded-md border border-border p-3">
              <div>
                <Label htmlFor="inboundAutoLead" className="text-sm font-medium text-foreground">Create a lead from every new chat</Label>
                <p className="text-sm text-muted-foreground">Workspace default. Each linked-by-QR number can override it below.</p>
              </div>
              <Switch id="inboundAutoLead" checked={Boolean(settings.inboundAutoLead)} onCheckedChange={setWorkspaceAutoLead} disabled={!isAdmin || savingWorkspace} />
            </div>
          </Section>

          <Section title="Numbers" description="Connected numbers, their health as reported by Meta, and per-number lead handling.">
            {accountsLoading ? (
              <Skeleton className="h-24 rounded-md" />
            ) : accountsError ? (
              <p className="text-sm text-destructive">{accountsError}</p>
            ) : accounts.length === 0 ? (
              <div className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
                No WhatsApp number is connected yet.{" "}
                <Link href="/whatsapp/connect" className="font-medium text-primary underline-offset-2 hover:underline">Connect a number</Link>
              </div>
            ) : (
              <ul className="divide-y divide-border rounded-md border border-border">
                {accounts.map((acc) => {
                  const autoLead = acc.autoLead ?? Boolean(settings.inboundAutoLead);
                  return (
                    <li key={acc.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">{acc.label}</span>
                          <span className="rounded-sm border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">{acc.isQr ? "Linked by QR" : "Cloud API"}</span>
                          {acc.isDefault && <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[11px] text-foreground">Default</span>}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          {acc.number && <span className="font-mono tabular">{acc.number}</span>}
                          <span>{acc.status === "CONNECTED" ? "Connected" : acc.status?.toLowerCase().replace(/_/g, " ")}</span>
                          {acc.qualityRating && <span className={QUALITY_TONE[acc.qualityRating] || ""}>Quality {acc.qualityRating.toLowerCase()}</span>}
                          {acc.messagingLimit && <span>Limit {acc.messagingLimit.replace(/^TIER_/, "").toLowerCase()} / day</span>}
                        </div>
                        {acc.lastError && <p className="mt-1 text-xs text-destructive">{acc.lastError}</p>}
                      </div>
                      {acc.isQr && (
                        <label className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                          Auto-lead
                          <Switch
                            checked={autoLead}
                            onCheckedChange={(v) => setAccountAutoLead(acc, v)}
                            disabled={!isAdmin || savingAccount === acc.id}
                            aria-label={`Create leads from new chats on ${acc.label}`}
                          />
                        </label>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          <Section title="Sending limits" description="Applied by the server to every campaign. They protect your numbers from being restricted.">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Cloud API numbers</dt>
                <dd className="mt-1 text-sm text-foreground">
                  Meta sets each number&apos;s daily limit by its quality rating (shown above). Only approved templates can start a conversation; free text works within 24 hours of the customer&apos;s last message.
                </dd>
              </div>
              <div className="rounded-md border border-border p-3">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Numbers linked by QR</dt>
                <dd className={cn("mt-1 text-sm text-foreground", !pacing && "text-muted-foreground")}>
                  {pacing ? (
                    <>One message every <span className="tabular font-medium">{pacing.minGapSeconds}–{pacing.maxGapSeconds} s</span>, at most <span className="tabular font-medium">{pacing.dailyLimit}</span> campaign messages per number per day. Replies in Live Chat are not limited.</>
                  ) : "Paced sending is applied to every QR campaign."}
                </dd>
              </div>
            </dl>
          </Section>
        </div>
      )}
    </div>
  );
}
