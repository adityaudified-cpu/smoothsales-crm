"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Settings, Palette, Globe, SlidersHorizontal, UsersRound } from "lucide-react";
import { useAuth } from "@/lib/auth/auth-context";
import { hasAnyPermission, hasPermission } from "@/lib/auth/permissions";

export function SettingsNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  const canGeneralSettings = hasPermission(user, "SETTINGS_VIEW");
  const canTeamsAndPermissions = hasAnyPermission(user, [
    "USERS_VIEW",
    "TEAMS_VIEW",
    "ROLES_VIEW",
    "AUDIT_VIEW",
  ]);

  const tabs = [
    ...(canGeneralSettings
      ? [{ name: "General", href: "/settings", icon: Settings }]
      : []),
    ...(canTeamsAndPermissions
      ? [{ name: "Teams & Permissions", href: "/settings/access", icon: UsersRound }]
      : []),
    ...(canGeneralSettings
      ? [
          { name: "Branding & Theme", href: "/settings/branding", icon: Palette },
          { name: "Custom Fields", href: "/settings/custom-fields", icon: SlidersHorizontal },
          { name: "Custom Domain", href: "/settings/domain", icon: Globe },
        ]
      : []),
  ];

  return (
    <div className="flex items-center gap-1 border-b border-border pb-1 overflow-x-auto">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          pathname === tab.href ||
          (tab.href === "/settings/access" &&
            (pathname?.startsWith("/settings/access") ||
              pathname === "/teams" ||
              pathname === "/permissions"));

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors shrink-0",
              isActive
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.name}</span>
          </Link>
        );
      })}
    </div>
  );
}
