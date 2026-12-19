"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "@/components/settings/settings-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Download,
  KeyRound,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { rolesApi, settingsApi, teamsApi, usersApi } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { hasAnyPermission, hasPermission } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import { isSystemRole } from "@/components/permissions/perm-ui-helpers";
import { TeamsSectionPanel } from "@/components/settings/teams-section-panel";
import { PermissionsSectionPanel } from "@/components/settings/permissions-section-panel";

export default function SettingsAccessPage() {
  const { user: currentUser, refreshSession } = useAuth();

  const canViewTeamsSection = hasAnyPermission(currentUser, ["USERS_VIEW", "TEAMS_VIEW"]);
  const canViewPermSection = hasAnyPermission(currentUser, ["ROLES_VIEW", "SETTINGS_EDIT", "AUDIT_VIEW"]);

  const canCreateUser = hasPermission(currentUser, "USERS_CREATE");
  const canEditUser = hasPermission(currentUser, "USERS_EDIT");
  const canDeleteUser = hasPermission(currentUser, "USERS_DELETE");
  const canCreateTeam = hasAnyPermission(currentUser, ["TEAMS_CREATE", "USERS_CREATE"]);
  const canEditTeam = hasAnyPermission(currentUser, ["TEAMS_EDIT", "USERS_EDIT"]);
  const canDeleteTeam = hasAnyPermission(currentUser, ["TEAMS_DELETE", "USERS_DELETE"]);

  const canCreateRole = hasPermission(currentUser, "ROLES_CREATE");
  const canEditRole = hasPermission(currentUser, "ROLES_EDIT");
  const canDeleteRole = hasPermission(currentUser, "ROLES_DELETE");
  const canAssignMembers = hasAnyPermission(currentUser, ["ROLES_EDIT", "USERS_EDIT"]);
  const canEditSettings = hasPermission(currentUser, "SETTINGS_EDIT");
  const canViewAudit = hasAnyPermission(currentUser, ["AUDIT_VIEW", "ROLES_VIEW", "USERS_VIEW"]);

  const [section, setSection] = useState("teams"); // teams | permissions
  const [teamsTab, setTeamsTab] = useState("users"); // users | teams | hierarchy
  const [permTab, setPermTab] = useState("roles"); // roles | matrix | assignments | policies

  const [roles, setRoles] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [teams, setTeams] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [hierarchyMode, setHierarchyMode] = useState("HIERARCHICAL");
  const [directoryTotal, setDirectoryTotal] = useState(0);
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);

  const teamsRef = useRef(null);
  const permsRef = useRef(null);

  // Respect permissions on default section + URL parameters
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const reqSection = sp.get("section");
    const reqTab = sp.get("tab");

    if (reqSection === "permissions" && canViewPermSection) {
      setSection("permissions");
    } else if (reqSection === "teams" && canViewTeamsSection) {
      setSection("teams");
    } else if (!canViewTeamsSection && canViewPermSection) {
      setSection("permissions");
    }

    if (reqTab) {
      if (["users", "teams", "hierarchy"].includes(reqTab)) setTeamsTab(reqTab);
      if (["roles", "matrix", "assignments", "policies"].includes(reqTab)) setPermTab(reqTab);
    }
  }, [canViewTeamsSection, canViewPermSection]);

  // Keep clean query URL in sync without full navigation
  const syncUrl = useCallback((nextSection, nextTab) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("section", nextSection);
    if (nextTab) url.searchParams.set("tab", nextTab);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const handleSectionChange = useCallback((nextSection) => {
    setSection(nextSection);
    syncUrl(nextSection, nextSection === "teams" ? teamsTab : permTab);
  }, [syncUrl, teamsTab, permTab]);

  const handleTeamsTabChange = useCallback((nextTab) => {
    setTeamsTab(nextTab);
    syncUrl("teams", nextTab);
  }, [syncUrl]);

  const handlePermTabChange = useCallback((nextTab) => {
    setPermTab(nextTab);
    syncUrl("permissions", nextTab);
  }, [syncUrl]);

  const loadSharedData = useCallback(async () => {
    setIsLoadingMeta(true);
    try {
      const [rolesRes, catRes, teamsRes, statsRes, usersRes, hierRes] =
        await Promise.allSettled([
          rolesApi.list(),
          rolesApi.permissionsCatalog(),
          teamsApi.list(),
          usersApi.stats(),
          usersApi.list({ page: 0, size: 500, sort: "firstName,asc" }),
          settingsApi.getHierarchy(),
        ]);

      if (rolesRes.status === "fulfilled" && Array.isArray(rolesRes.value)) {
        setRoles(rolesRes.value);
      }
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value)) {
        setCatalog(catRes.value);
      }
      if (teamsRes.status === "fulfilled" && Array.isArray(teamsRes.value)) {
        setTeams(teamsRes.value);
      }
      if (statsRes.status === "fulfilled" && statsRes.value) {
        setStats(statsRes.value);
      }
      if (usersRes.status === "fulfilled" && usersRes.value?.items) {
        setAllUsers(usersRes.value.items);
        setDirectoryTotal((prev) => (prev === 0 ? usersRes.value.total || usersRes.value.items.length : prev));
      }
      if (hierRes.status === "fulfilled" && hierRes.value?.hierarchyMode) {
        setHierarchyMode(hierRes.value.hierarchyMode);
      }
    } finally {
      setIsLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    loadSharedData();
  }, [loadSharedData]);

  const handleDataChanged = useCallback(async () => {
    await loadSharedData();
    await refreshSession?.();
  }, [loadSharedData, refreshSession]);

  const handleOpenPolicies = useCallback(() => {
    setSection("permissions");
    setPermTab("policies");
    syncUrl("permissions", "policies");
  }, [syncUrl]);

  const kpis = useMemo(() => {
    if (section === "teams") {
      const totalMembers = stats?.totalUsers ?? allUsers.length;
      return [
        {
          label: "Total Members",
          value: totalMembers,
          sub: `${stats?.activeUsers ?? 0} active • ${stats?.inactiveUsers ?? 0} inactive`,
          icon: Users,
        },
        {
          label: "Online Now",
          value: stats?.onlineNow ?? 0,
          sub: "Live or on active call",
          icon: UserCheck,
        },
        {
          label: "Pending Invites",
          value: stats?.pendingInvites ?? 0,
          sub: "Awaiting activation",
          icon: Send,
        },
        {
          label: "Pods & 2FA",
          value: `${stats?.twoFactorEnabledCount ?? 0}/${totalMembers}`,
          sub: `${stats?.activeTeamsCount ?? teams.filter((t) => t.active).length} active teams`,
          icon: ShieldCheck,
        },
      ];
    }

    const systemCount = roles.filter((r) => isSystemRole(r)).length;
    const customCount = roles.length - systemCount;
    const enforced2faCount = roles.filter((r) => r.require2fa).length;
    return [
      {
        label: "Total Roles",
        value: roles.length,
        sub: `${systemCount} system • ${customCount} custom`,
        icon: ShieldCheck,
      },
      {
        label: "Catalog Permissions",
        value: catalog.length || 43,
        sub: "Granular API & route keys",
        icon: KeyRound,
      },
      {
        label: "2FA Enforced Roles",
        value: enforced2faCount,
        sub: "Mandatory OTP on sign-in",
        icon: ShieldCheck,
      },
      {
        label: "Assigned Users",
        value: allUsers.length,
        sub: `Hierarchy: ${hierarchyMode}`,
        icon: Users,
      },
    ];
  }, [section, stats, allUsers, teams, roles, catalog, hierarchyMode]);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Settings"
        subtitle="Manage workspace configuration, team directory, reporting pods, custom roles, and access security."
      />

      <SettingsNav />

      {/* Unified Top Control Bar: Primary Switcher (Teams & Users | Permissions) + Context Actions */}
      <Card className="p-2.5 sm:p-3 bg-card border border-border rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-none">
        <div
          role="tablist"
          aria-label="Teams and permissions sections"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-muted/70 border border-border max-w-full overflow-x-auto"
        >
          {canViewTeamsSection && (
            <button
              type="button"
              role="tab"
              aria-selected={section === "teams"}
              onClick={() => handleSectionChange("teams")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                section === "teams"
                  ? "bg-card text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <UsersRound className="h-3.5 w-3.5 text-primary" />
              <span>Teams &amp; Users</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono tabular">
                {stats?.totalUsers ?? directoryTotal ?? allUsers.length}
              </Badge>
            </button>
          )}

          {canViewPermSection && (
            <button
              type="button"
              role="tab"
              aria-selected={section === "permissions"}
              onClick={() => handleSectionChange("permissions")}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                section === "permissions"
                  ? "bg-card text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              <span>Permissions &amp; Access</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-mono tabular">
                {roles.length}
              </Badge>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => (section === "teams" ? teamsRef.current?.refresh() : loadSharedData())}
            disabled={isLoadingMeta}
            aria-label="Refresh workspace data"
            className="h-8 px-2.5 gap-1.5 text-xs"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isLoadingMeta && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>

          {section === "teams" ? (
            <>
              {teamsTab === "users" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => teamsRef.current?.exportCsv()}
                  className="h-8 px-2.5 gap-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export CSV</span>
                </Button>
              )}

              {canCreateTeam && teamsTab === "teams" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => teamsRef.current?.openCreateTeam()}
                  className="h-8 gap-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Team</span>
                </Button>
              )}

              {canCreateTeam && teamsTab !== "teams" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => teamsRef.current?.openCreateTeam()}
                  className="h-8 gap-1.5 text-xs"
                >
                  <UsersRound className="h-3.5 w-3.5" />
                  <span>New Team</span>
                </Button>
              )}

              {canCreateUser && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => teamsRef.current?.openAddMember()}
                  className="h-8 gap-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Member</span>
                </Button>
              )}
            </>
          ) : (
            canCreateRole && (
              <Button
                type="button"
                size="sm"
                onClick={() => permsRef.current?.openCreateRole()}
                className="h-8 gap-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Custom Role</span>
              </Button>
            )
          )}
        </div>
      </Card>

      {/* Focused 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="px-3 py-2.5 bg-card border border-border rounded-xl flex items-start justify-between gap-3 shadow-none">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">{item.label}</p>
                <p className="text-lg font-extrabold text-foreground tracking-tight tabular">{item.value}</p>
                <p className="text-[10px] text-muted-foreground truncate">{item.sub}</p>
              </div>
              <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Active Workspace Section */}
      {section === "teams" && canViewTeamsSection ? (
        <TeamsSectionPanel
          ref={teamsRef}
          activeTab={teamsTab}
          onTabChange={handleTeamsTabChange}
          roles={roles}
          teams={teams}
          allUsers={allUsers}
          stats={stats}
          isLoadingMeta={isLoadingMeta}
          canCreateUser={canCreateUser}
          canEditUser={canEditUser}
          canDeleteUser={canDeleteUser}
          canCreateTeam={canCreateTeam}
          canEditTeam={canEditTeam}
          canDeleteTeam={canDeleteTeam}
          onDataChanged={handleDataChanged}
          onOpenPolicies={handleOpenPolicies}
          onTotalUsersChange={setDirectoryTotal}
        />
      ) : canViewPermSection ? (
        <PermissionsSectionPanel
          ref={permsRef}
          activeTab={permTab}
          onTabChange={handlePermTabChange}
          roles={roles}
          catalog={catalog}
          allUsers={allUsers}
          isLoading={isLoadingMeta}
          canCreateRole={canCreateRole}
          canEditRole={canEditRole}
          canDeleteRole={canDeleteRole}
          canAssignMembers={canAssignMembers}
          canEditSettings={canEditSettings}
          canViewAudit={canViewAudit}
          onDataChanged={handleDataChanged}
        />
      ) : null}
    </div>
  );
}
