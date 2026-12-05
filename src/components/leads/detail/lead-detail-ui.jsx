"use client";

import { format, formatDistanceToNowStrict } from "date-fns";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { customerToLead } from "@/lib/api/mappers";
import { cn } from "@/lib/utils";

// Backend Customer.LeadStage, in pipeline order. Lost and Junk close the lead.
export const OPEN_STAGES = [
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "QUALIFIED", label: "Qualified" },
  { value: "SITE_VISIT_SCHEDULED", label: "Visit scheduled" },
  { value: "SITE_VISIT_DONE", label: "Visit done" },
  { value: "NEGOTIATION", label: "Negotiation" },
  { value: "BOOKED", label: "Won" },
];
export const CLOSED_STAGES = [
  { value: "LOST", label: "Lost" },
  { value: "JUNK", label: "Junk" },
];
export const STAGE_LABEL = Object.fromEntries([...OPEN_STAGES, ...CLOSED_STAGES].map((s) => [s.value, s.label]));

export const SOURCE_LABEL = {
  MANUAL: "Added by hand",
  IMPORT: "Import",
  META_LEAD_AD: "Meta lead ad",
  FACEBOOK_AD: "Facebook ad",
  GOOGLE: "Google",
  GOOGLE_AD: "Google Ads",
  WEBSITE: "Website",
  WEB_FORM: "Web form",
  INDIAMART: "IndiaMART",
  JUSTDIAL: "JustDial",
  LINKEDIN: "LinkedIn",
  WHATSAPP_CTWA: "WhatsApp",
  WHATSAPP_CAMPAIGN: "WhatsApp campaign",
  CALL_CAMPAIGN: "Call campaign",
  PORTAL_99ACRES: "99acres",
  PORTAL_MAGICBRICKS: "MagicBricks",
  PORTAL_HOUSING: "Housing.com",
  REFERRAL: "Referral",
  WALK_IN: "Walk-in",
  OTHER: "Other",
};

export const sourceLabel = (customer) =>
  customer?.source === "OTHER" && customer?.sourceDetail
    ? customer.sourceDetail
    : SOURCE_LABEL[customer?.source] || customer?.source || "Unknown";

export function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "3h ago" / "in 2d" / "Just now". */
export function ago(value) {
  const d = toDate(value);
  if (!d) return "";
  if (Math.abs(Date.now() - d.getTime()) < 60000) return "Just now";
  return formatDistanceToNowStrict(d, { addSuffix: true });
}

export const stamp = (value, pattern = "dd MMM yyyy, h:mm a") => {
  const d = toDate(value);
  return d ? format(d, pattern) : "";
};

/** datetime-local value (local time) ↔ Date. */
export const toLocalInput = (value) => {
  const d = toDate(value);
  if (!d) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const formatMoney = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n % 1e7 ? 2 : 0)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n % 1e5 ? 2 : 0)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
};

export const initials = (name = "") =>
  String(name).trim().split(/\s+/).map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";

export function parseCustomFields(json) {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** A titled panel. Borders first, one step lighter than the page. */
export function Panel({ title, icon: Icon, action, children, className, id, bodyClassName }) {
  return (
    <section id={id} aria-label={typeof title === "string" ? title : undefined} className={cn("rounded-lg border border-border bg-card", className)}>
      {(title || action) && (
        <header className="flex min-h-11 items-center justify-between gap-2 border-b border-border px-4 py-2">
          <h2 className="flex min-w-0 items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />}
            <span className="truncate">{title}</span>
          </h2>
          {action}
        </header>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Label / value line; value wraps rather than truncates so nothing is hidden. */
export function Field({ label, children, mono }) {
  const empty = children == null || children === "" || children === false;
  return (
    <div className="grid grid-cols-[minmax(96px,40%)_1fr] items-baseline gap-3 py-1.5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 break-words text-[13px] text-foreground", mono && "font-mono text-xs", empty && "text-muted-foreground/70")}>
        {empty ? "—" : children}
      </dd>
    </div>
  );
}

export function PanelError({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
      <p className="flex items-start gap-2 text-[13px] text-foreground">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
        {message}
      </p>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry} className="h-8 gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />Retry
        </Button>
      )}
    </div>
  );
}

/**
 * Tells other cards and the cached leads list that the lead changed. With a full customer the
 * list updates its row in place; with only an id the cards reload what they show.
 */
export function announceLeadUpdated(customer) {
  if (!customer?.id) return;
  const lead = customer.stage ? customerToLead(customer) : { id: customer.id };
  window.dispatchEvent(new CustomEvent("smoothsales:lead-updated", { detail: { lead } }));
}
