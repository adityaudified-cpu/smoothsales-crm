"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Plug, Settings, ShieldCheck, UsersRound } from "lucide-react";
import { useAuth } from "@/lib/auth/auth-context";
import { hasPermission } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";

// Workspace administration lives in a few places; this strip ties them together.
const TABS = [
  { name: "General", href: "/settings", icon: Settings, permission: "SETTINGS_VIEW" },
  { name: "Team & users", href: "/teams", icon: UsersRound, permission: "USERS_VIEW" },
  { name: "Roles & permissions", href: "/permissions", icon: ShieldCheck, permission: "ROLES_VIEW" },
  { name: "WhatsApp", href: "/whatsapp/settings", icon: MessageCircle, permission: "WHATSAPP_VIEW" },
  { name: "Integrations", href: "/integrations", icon: Plug, permission: null },
];

export function SettingsNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const tabs = TABS.filter((tab) => hasPermission(user, tab.permission));

  return (
    <nav aria-label="Settings sections" className="flex items-center gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {tab.name}
          </Link>
        );
      })}
    </nav>
  );
}
