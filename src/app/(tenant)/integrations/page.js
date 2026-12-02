"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, AlertTriangle, CheckCheck, Clock, Layers, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DeliveryLog } from "@/components/integrations/delivery-log";
import { DETAIL_KEYS, IntegrationCard } from "@/components/integrations/integration-card";
import { Empty, LoadError, ago } from "@/components/integrations/shared";
import { UniversalConfigModal } from "@/components/integrations/universal-config-modal";
import { deleteIntegration, listIntegrations, saveIntegration, testIntegration } from "@/lib/api/integrations";
import { websiteChatApi } from "@/lib/api/website-chat";
import { INTEGRATION_CATALOG } from "@/lib/integrations-catalog";
import { cn } from "@/lib/utils";

// Website chat keeps its settings in its own table; its status comes from the widget.
const loadChat = () => websiteChatApi.widget().catch(() => null);

// Lead sources and ad feedback first, in this order; everything else keeps catalog order.
const PRIORITY = ["meta_ads", "meta_capi", "website", "google_ads", "google_oci", "wordpress", "wix", "shopify", "website_chat"];
const DESCRIBE = {
  meta_ads: "Facebook and Instagram lead forms, straight into your lead list.",
  meta_capi: "Tells Meta which leads became customers, so ads find more like them.",
  google_ads: "Leads from Google Ads lead form assets.",
  google_oci: "Uploads lead stages to Google Ads as offline conversions.",
  website_chat: "A chat bubble on your site; visitors become leads.",
};
const CATEGORIES = [
  ["all", "All channels"], ["Ads", "Ads & social"], ["Forms", "Websites & forms"], ["Portals", "Portals & B2B"],
  ["Telephony", "Telephony"], ["Messaging", "Messaging & AI"], ["Payments", "Payments"], ["Productivity", "Productivity"],
];

function Metric({ icon: Icon, label, value, tone = "muted" }) {
  const tones = { success: "bg-success/10 text-success", warning: "bg-warning/10 text-warning", info: "bg-info/10 text-info", muted: "bg-muted text-muted-foreground" };
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card p-4">
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className="tabular truncate text-xl font-semibold tracking-tight text-foreground">{value}</p>
      </div>
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-md", tones[tone])} aria-hidden><Icon className="h-4 w-4" /></span>
    </div>
  );
}

function CardSkeletons() {
  return (
    <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading integrations">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-48 rounded-lg border border-border bg-muted/60 animate-pulse" />)}
    </div>
  );
}

export default function IntegrationsPage() {
  const router = useRouter();
  const [state, setState] = useState("loading"); // loading | ready | error | forbidden
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [view, setView] = useState("grid"); // grid | log
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [onlyConnected, setOnlyConnected] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [disconnecting, setDisconnecting] = useState(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [list, chat] = await Promise.all([listIntegrations(), loadChat()]);
      setItems((Array.isArray(list) ? list : []).map((i) => (i.key === "website_chat" && chat
        ? { ...i, configured: true, enabled: chat.enabled, status: chat.enabled ? "connected" : "disabled", lastEventAt: chat.lastSeenAt }
        : i)));
      setState("ready");
    } catch (e) {
      setState((s) => (s === "ready" ? s : e?.status === 403 ? "forbidden" : "error"));
      if (e?.status !== 403) toast.error(e?.message || "Could not load integrations");
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // The server list is the truth for status; the local catalog only fills in descriptions.
  const catalog = useMemo(() => items.map((i) => {
    const c = INTEGRATION_CATALOG.find((x) => x.key === i.key);
    return { ...i, displayName: i.name, description: DESCRIBE[i.key] || i.description || c?.description || "" };
  }), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog
      .filter((i) => category === "all" || i.category === category)
      .filter((i) => !onlyConnected || i.status === "connected" || i.status === "pending")
      .filter((i) => !q || [i.displayName, i.description, i.category].some((t) => (t || "").toLowerCase().includes(q)));
    const rank = (k) => { const n = PRIORITY.indexOf(k); return n === -1 ? PRIORITY.length : n; };
    return [...list].sort((a, b) => rank(a.key) - rank(b.key));
  }, [catalog, category, onlyConnected, query]);

  const connected = catalog.filter((i) => i.status === "connected").length;
  const attention = catalog.filter((i) => i.status === "error" || i.status === "pending").length;
  const lastLead = catalog.filter((i) => i.key !== "meta_capi" && i.key !== "google_oci").map((i) => i.lastEventAt).filter(Boolean).sort().at(-1);

  const configure = (item) => {
    if (item.key === "whatsapp") router.push("/whatsapp/connect");
    else if (DETAIL_KEYS.has(item.key)) router.push(`/integrations/${item.key}`);
    else setSelected(item);
  };

  const save = async (key, payload, close = false) => {
    setSaving(true);
    try {
      await saveIntegration(key, payload);
      toast.success("Saved");
      if (close) setSelected(null);
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item, on) => {
    setToggling(item.key);
    try {
      await saveIntegration(item.key, { enabled: on });
      toast.success(on ? `${item.displayName} resumed` : `${item.displayName} paused`);
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not change it");
    } finally {
      setToggling(null);
    }
  };

  const test = async (item) => {
    setTesting(item.key);
    try {
      const r = await testIntegration(item.key);
      if (r?.success) toast.success(r.message || "Connection works");
      else toast.error(r?.message || "The check failed");
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not run the check");
    } finally {
      setTesting(null);
    }
  };

  const disconnect = async () => {
    if (!disconnecting) return;
    setRemoving(true);
    try {
      await deleteIntegration(disconnecting.key);
      toast.success(`${disconnecting.displayName} disconnected`);
      setDisconnecting(null);
      await load();
    } catch (e) {
      toast.error(e?.message || "Could not disconnect");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-5 pb-16">
      <header className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Integrations</h1>
            {state === "ready" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs font-medium text-foreground">
                <span className={cn("h-2 w-2 rounded-full", connected ? "bg-success" : "bg-muted-foreground/40")} aria-hidden />
                <span className="tabular">{connected} of {catalog.length}</span> connected
              </span>
            )}
          </div>
          <p className="max-w-prose text-sm text-muted-foreground">Bring leads in from your ads, websites and portals, and tell the ad platforms which ones became customers.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={load} disabled={refreshing}><RefreshCw className={cn(refreshing && "animate-spin")} /> Refresh</Button>
          <Button variant={view === "log" ? "default" : "secondary"} size="sm" aria-pressed={view === "log"} onClick={() => setView((v) => (v === "log" ? "grid" : "log"))}>
            <Activity /> Delivery log
          </Button>
        </div>
      </header>

      {state === "ready" && (
        <div className="grid w-full min-w-0 grid-cols-2 gap-3 md:grid-cols-4">
          <Metric icon={CheckCheck} label="Connected" value={connected} tone="success" />
          <Metric icon={Layers} label="Available" value={catalog.filter((i) => i.available).length} tone="info" />
          <Metric icon={AlertTriangle} label="Needs attention" value={attention} tone={attention ? "warning" : "muted"} />
          <Metric icon={Clock} label="Last lead received" value={lastLead ? ago(lastLead) : "None yet"} />
        </div>
      )}

      {view === "log" ? (
        <DeliveryLog showSource title="Delivery log" description="The last 100 webhook deliveries from Meta, your websites and other lead sources. Google Ads submissions are on the Google Ads page." emptyText="Nothing received yet." />
      ) : (
        <>
          <div className="sticky top-0 z-20 flex w-full min-w-0 flex-col items-stretch justify-between gap-2 rounded-lg border border-border bg-card/95 p-2 backdrop-blur supports-[backdrop-filter]:bg-card/85 2xl:flex-row 2xl:items-center">
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto p-0.5 [scrollbar-width:none] md:flex-wrap md:overflow-visible" role="group" aria-label="Category">
              {CATEGORIES.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}
                  className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    category === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 items-center gap-2 p-0.5">
              <div className="relative min-w-0 flex-1 2xl:w-60">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" aria-hidden />
                <Input type="search" aria-label="Search integrations" placeholder="Search integrations" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 pl-8 text-xs" />
              </div>
              <Button variant={onlyConnected ? "secondary" : "outline"} size="sm" aria-pressed={onlyConnected} onClick={() => setOnlyConnected((v) => !v)} className="shrink-0">
                <span className={cn("h-2 w-2 rounded-full", onlyConnected ? "bg-success" : "bg-muted-foreground/40")} aria-hidden /> Connected only
              </Button>
            </div>
          </div>

          {state === "loading" && <CardSkeletons />}
          {state === "error" && <LoadError message="Could not load integrations." onRetry={load} />}
          {state === "forbidden" && <Empty>You do not have access to integrations. Ask a workspace admin.</Empty>}
          {state === "ready" && (filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">No integration matches these filters.</p>
              <Button variant="outline" size="sm" onClick={() => { setQuery(""); setCategory("all"); setOnlyConnected(false); }}><X /> Clear filters</Button>
            </div>
          ) : (
            <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((item) => (
                <IntegrationCard key={item.key} item={item} onConfigure={configure} onToggle={toggle} onTest={test}
                  onDisconnect={setDisconnecting} testing={testing === item.key} toggling={toggling === item.key} />
              ))}
            </div>
          ))}
        </>
      )}

      {selected && <UniversalConfigModal integration={selected} isOpen onClose={() => setSelected(null)} onSave={save} saving={saving} />}

      <AlertDialog open={!!disconnecting} onOpenChange={(o) => { if (!o && !removing) setDisconnecting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect {disconnecting?.displayName}?</AlertDialogTitle>
            <AlertDialogDescription>Its stored settings and keys are deleted and it stops sending leads. Leads already in the CRM are kept.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <Button type="button" disabled={removing} onClick={disconnect} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {removing && <RefreshCw className="animate-spin" />} Disconnect
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
