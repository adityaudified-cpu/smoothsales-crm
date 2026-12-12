"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  GitBranch,
  LayoutDashboard,
  Loader2,
  MessageCircle,
  Plug,
  Settings,
  UserCheck,
  Users,
  UsersRound,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { dashboardApi } from "@/lib/api/dashboard";
import { encodeLeadId } from "@/lib/lead-id-codec";

const WORKSPACE_ROUTES = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: "G D" },
  { label: "Active Leads Queue", href: "/leads/active", icon: Users, shortcut: "G L" },
  { label: "Worked Leads Ledger", href: "/leads/worked", icon: UserCheck },
  { label: "Follow-ups Hub", href: "/activities", icon: CalendarClock, shortcut: "G F" },
  { label: "Deals & Pipeline", href: "/deals", icon: Briefcase, shortcut: "G P" },
  { label: "WhatsApp Live Chat", href: "/whatsapp/chat", icon: MessageCircle },
  { label: "Distribution Rules", href: "/distribution-rules", icon: GitBranch },
  { label: "Teams & Permissions", href: "/settings/access", icon: UsersRound },
  { label: "Reports & Analytics", href: "/reports", icon: BarChart3 },
  { label: "Integrations", href: "/integrations", icon: Plug },
  { label: "Settings", href: "/settings", icon: Settings },
];

function formatINRCompact(value) {
  const num = Number(value || 0);
  if (!num) return "₹0";
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

export function GlobalCommandPalette({ open, onOpenChange }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({ leads: [], deals: [] });
  const abortRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        // Respect Active Leads local table search focus when present
        const leadsSearch = document.querySelector("[data-leads-search]");
        if (leadsSearch && !open) return;
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults({ leads: [], deals: [] });
      abortRef.current?.abort();
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setResults({ leads: [], deals: [] });
      setLoading(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      try {
        const data = await dashboardApi.search(q, { limit: 8, signal: controller.signal });
        setResults({
          leads: Array.isArray(data?.leads) ? data.leads : [],
          deals: Array.isArray(data?.deals) ? data.deals : [],
        });
      } catch (err) {
        if (err?.name !== "AbortError") {
          setResults({ leads: [], deals: [] });
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const navigate = (href) => {
    onOpenChange(false);
    router.push(href);
  };

  const matchedRoutes = WORKSPACE_ROUTES.filter(
    (route) =>
      !query.trim() ||
      route.label.toLowerCase().includes(query.trim().toLowerCase())
  ).slice(0, query.trim().length >= 2 ? 4 : 8);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 max-w-xl border border-border bg-popover shadow-overlay rounded-xl">
        <DialogTitle className="sr-only">Global Command Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search CRM leads, deals, and jump to workspace pages.
        </DialogDescription>
        <Command shouldFilter={false} className="bg-transparent">
          <div className="relative [&_[cmdk-input-wrapper]]:pr-12">
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search leads by name, phone, company, or deals…"
              className="text-sm"
            />
            {loading && (
              <Loader2 className="absolute right-10 top-3.5 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <CommandList className="max-h-[380px] p-1.5">
            {query.trim().length >= 2 &&
              !loading &&
              results.leads.length === 0 &&
              results.deals.length === 0 && (
                <CommandEmpty className="py-8 text-xs text-muted-foreground">
                  No matching leads or deals found for &ldquo;{query.trim()}&rdquo;.
                </CommandEmpty>
              )}

            {results.leads.length > 0 && (
              <CommandGroup heading="Leads & Contacts">
                {results.leads.map((lead) => (
                  <CommandItem
                    key={`lead-${lead.id}`}
                    value={`lead-${lead.id}-${lead.name}`}
                    onSelect={() => navigate(`/leads/active/${encodeLeadId(lead.id)}`)}
                    className="flex items-center justify-between gap-3 py-2 cursor-pointer rounded-md"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">
                        {lead.name}
                        {lead.company ? (
                          <span className="font-normal text-muted-foreground"> · {lead.company}</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate">
                        {lead.phone || "No phone"}
                        {lead.ownerName ? ` · Owner: ${lead.ownerName}` : ""}
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {lead.stage}
                    </Badge>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {results.deals.length > 0 && (
              <>
                {results.leads.length > 0 && <CommandSeparator className="my-1" />}
                <CommandGroup heading="Deals">
                  {results.deals.map((deal) => (
                    <CommandItem
                      key={`deal-${deal.id}`}
                      value={`deal-${deal.id}-${deal.title}`}
                      onSelect={() =>
                        navigate(
                          deal.customerId
                            ? `/leads/active/${encodeLeadId(deal.customerId)}`
                            : "/deals"
                        )
                      }
                      className="flex items-center justify-between gap-3 py-2 cursor-pointer rounded-md"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {deal.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {deal.customerName || "Deal"} · {deal.stage}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-primary tabular-nums shrink-0">
                        {formatINRCompact(deal.dealValue)}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            {matchedRoutes.length > 0 && (
              <>
                {(results.leads.length > 0 || results.deals.length > 0) && (
                  <CommandSeparator className="my-1" />
                )}

                <CommandGroup heading="Quick Navigation">
                  {matchedRoutes.map((route) => {
                    const Icon = route.icon;
                    return (
                      <CommandItem
                        key={route.href}
                        value={route.label}
                        onSelect={() => navigate(route.href)}
                        className="flex items-center gap-2.5 py-2 cursor-pointer rounded-md text-xs"
                      >
                        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium text-foreground">{route.label}</span>
                        {route.shortcut && (
                          <CommandShortcut className="text-[10px] font-mono">
                            {route.shortcut}
                          </CommandShortcut>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
