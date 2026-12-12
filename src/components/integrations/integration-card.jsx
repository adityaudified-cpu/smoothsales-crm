"use client";

import Link from "next/link";
import { ArrowRight, ExternalLink, Loader2, Settings2, SlidersHorizontal, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getIntegrationLogo } from "./brand-logos";
import { IntegrationStatus, ago } from "./shared";

/** Integrations with their own detail screen; the card sends people there instead of a modal. */
export const DETAIL_KEYS = new Set([
  "meta_ads",
  "meta_capi",
  "website",
  "wordpress",
  "wix",
  "shopify",
  "google_ads",
  "google_oci",
  "website_chat",
  "calendly",
  "google_meet",
  "google_sheets",
  "exotel",
]);

const OUTBOUND = new Set(["meta_capi", "google_oci"]);

function activity(item) {
  if (item.status === "error") return item.lastTestMessage || "The last check failed";
  if (item.lastEventAt) {
    const verb = OUTBOUND.has(item.key) ? "Last sent" : item.key === "website_chat" ? "Seen on your site" : "Last lead";
    return `${verb} ${ago(item.lastEventAt)}`;
  }
  if (item.status === "pending") return "Add the script to your website";
  if (item.status === "connected") return "No activity yet";
  return null;
}

/**
 * One integration in the hub grid. Every control does what it says against the API: the switch
 * pauses or resumes a configured integration, Test runs the provider check, Disconnect deletes
 * the stored settings after a confirmation.
 */
export function IntegrationCard({ item, onToggle, onConfigure, onTest, onDisconnect, testing = false, toggling = false }) {
  const name = item.displayName || item.name || item.key;
  const href = `/integrations/${item.key}`;
  const live = item.status === "connected";
  const hasDetail = DETAIL_KEYS.has(item.key);
  // The switch only exists where pausing is a stored setting of this integration.
  const canToggle = !hasDetail && item.key !== "whatsapp" && item.configured && item.kind !== "NATIVE";
  const canTest = !hasDetail && item.configured && item.kind === "API_TOKEN" && onTest;
  const note = activity(item);

  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col justify-between rounded-lg border bg-card p-4 shadow-panel transition-colors duration-200",
        live ? "border-success/40 hover:border-success/60" : "border-border hover:border-foreground/20",
        !item.available && "opacity-70",
      )}
    >
      <div className="min-w-0 space-y-3">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link href={href} tabIndex={-1} aria-hidden className="shrink-0">
              <span className="grid h-11 w-11 place-items-center rounded-lg border border-border bg-card p-2">
                {getIntegrationLogo(item.key, "h-6 w-6")}
              </span>
            </Link>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-semibold text-foreground" title={name}>
                <Link href={href} className="rounded hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {name}
                </Link>
              </h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.category || "General"}</p>
            </div>
          </div>
          {canToggle && (
            <Switch
              checked={!!item.enabled}
              disabled={toggling}
              onCheckedChange={(on) => onToggle?.(item, on)}
              aria-label={`${item.enabled ? "Pause" : "Resume"} ${name}`}
            />
          )}
        </div>

        <p className="min-h-9 text-xs leading-relaxed text-muted-foreground line-clamp-2">{item.description}</p>

        <div className="flex min-w-0 items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          <IntegrationStatus status={item.status} />
          {note && <span className="truncate text-2xs text-muted-foreground" title={note}>{note}</span>}
        </div>
      </div>

      <div className="mt-3 flex min-w-0 items-center justify-between gap-1.5 border-t border-border/60 pt-3">
        <div className="flex shrink-0 items-center gap-1">
          {canTest && (
            <Button variant="ghost" size="sm" onClick={() => onTest(item)} disabled={testing} className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground">
              {testing ? <Loader2 className="animate-spin" /> : <Zap />} Test
            </Button>
          )}
          <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground">
            <Link href={href}><ExternalLink /> Details</Link>
          </Button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!item.available ? (
            <span className="text-xs text-muted-foreground">Coming soon</span>
          ) : item.key === "whatsapp" ? (
            <Button size="sm" onClick={() => onConfigure?.(item)} className="h-8 px-2.5 text-xs">Manage numbers <ArrowRight /></Button>
          ) : item.configured ? (
            <>
              {!hasDetail && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" aria-label={`More actions for ${name}`}>
                      <SlidersHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onSelect={() => onConfigure?.(item)} className="gap-2 text-xs"><Settings2 className="h-3.5 w-3.5" /> Settings</DropdownMenuItem>
                    {canTest && <DropdownMenuItem onSelect={() => onTest(item)} className="gap-2 text-xs"><Zap className="h-3.5 w-3.5" /> Test connection</DropdownMenuItem>}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => onDisconnect?.(item)} className="gap-2 text-xs text-destructive focus:text-destructive">
                      <Trash2 className="h-3.5 w-3.5" /> Disconnect
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button variant="secondary" size="sm" onClick={() => onConfigure?.(item)} className="h-8 px-2.5 text-xs">
                <Settings2 /> {hasDetail ? "Manage" : "Configure"}
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => onConfigure?.(item)} className="h-8 px-3 text-xs">Connect <ArrowRight /></Button>
          )}
        </div>
      </div>
    </article>
  );
}
