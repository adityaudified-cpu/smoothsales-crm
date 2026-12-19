"use client";

import React, { useCallback, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilterX,
  GitBranch,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { teamsApi, usersApi } from "@/lib/api/users";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  formatRelativeTime,
  getInitials,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  getTeamColorOption,
  PRESENCE_META,
  resolveUserPrimaryRole,
} from "@/components/teams/team-ui-helpers";
import { UserFormDialog } from "@/components/teams/user-form-dialog";
import { DeleteUserDialog } from "@/components/teams/delete-user-dialog";
import { ResetPasswordDialog } from "@/components/teams/reset-password-dialog";
import { TeamFormDialog } from "@/components/teams/team-form-dialog";
import { TeamMembersDialog } from "@/components/teams/team-members-dialog";
import { DeleteTeamDialog } from "@/components/teams/delete-team-dialog";
import { MemberDetailSheet } from "@/components/teams/member-detail-sheet";
import { OrgHierarchyTree } from "@/components/teams/org-hierarchy-tree";

const ALL_SENTINEL = "__all__";
const UNASSIGNED_MGR_SENTINEL = "__unassigned__";

function SortIcon({ active, dir }) {
  if (!active) return <ArrowUpDown className="h-3 w-3 opacity-45" aria-hidden="true" />;
  return dir === "asc" ? (
    <ArrowUp className="h-3 w-3 text-primary" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3 w-3 text-primary" aria-hidden="true" />
  );
}

function UserRowActionMenu({
  u,
  canCreateUser,
  canEditUser,
  canDeleteUser,
  onInspect,
  onEdit,
  onResendInvite,
  onResetPassword,
  onToggle2fa,
  onToggleStatus,
  onDelete,
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${u.fullName}`}
          className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="text-xs w-48">
        <DropdownMenuItem onClick={() => onInspect(u)} className="gap-2">
          <Eye className="h-3.5 w-3.5" />
          Inspect &amp; Activity
        </DropdownMenuItem>
        {canEditUser && (
          <DropdownMenuItem onClick={() => onEdit(u)} className="gap-2">
            <Pencil className="h-3.5 w-3.5" />
            Edit Details
          </DropdownMenuItem>
        )}
        {canCreateUser && u.pendingInvite && (
          <DropdownMenuItem onClick={() => onResendInvite(u)} className="gap-2">
            <Send className="h-3.5 w-3.5" />
            Resend Invite
          </DropdownMenuItem>
        )}
        {canEditUser && (
          <>
            <DropdownMenuItem onClick={() => onResetPassword(u)} className="gap-2">
              <KeyRound className="h-3.5 w-3.5" />
              Reset Password
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onToggle2fa(u)} className="gap-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              {u.twoFactorEnabled ? "Disable 2FA" : "Enable 2FA"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onToggleStatus(u)} className="gap-2">
              <ShieldAlert className="h-3.5 w-3.5" />
              {u.active ? "Deactivate User" : "Activate User"}
            </DropdownMenuItem>
          </>
        )}
        {canDeleteUser && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete(u)}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete &amp; Reassign
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const TeamsSectionPanel = React.forwardRef(function TeamsSectionPanel(
  {
    activeTab = "users",
    onTabChange,
    roles = [],
    teams = [],
    allUsers = [],
    stats = null,
    isLoadingMeta = false,
    canCreateUser,
    canEditUser,
    canDeleteUser,
    canCreateTeam,
    canEditTeam,
    canDeleteTeam,
    onDataChanged,
    onOpenPolicies,
    onTotalUsersChange,
  },
  ref
) {
  // Filtered directory state
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);

  // Deep user filters
  const [searchText, setSearchText] = useState("");
  const [roleFilter, setRoleFilter] = useState(ALL_SENTINEL);
  const [teamFilter, setTeamFilter] = useState(ALL_SENTINEL);
  const [accountFilter, setAccountFilter] = useState(ALL_SENTINEL);
  const [presenceFilter, setPresenceFilter] = useState(ALL_SENTINEL);
  const [twoFaFilter, setTwoFaFilter] = useState(ALL_SENTINEL);
  const [managerFilter, setManagerFilter] = useState(ALL_SENTINEL);
  const [sortField, setSortField] = useState("firstName");
  const [sortDir, setSortDir] = useState("asc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  // Team filters
  const [teamSearch, setTeamSearch] = useState("");
  const [teamStatusFilter, setTeamStatusFilter] = useState(ALL_SENTINEL);
  const [teamDeptFilter, setTeamDeptFilter] = useState(ALL_SENTINEL);

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkTeamTarget, setBulkTeamTarget] = useState("");
  const [bulkRoleTarget, setBulkRoleTarget] = useState("");
  const [isBulkRunning, setIsBulkRunning] = useState(false);

  // Modals & Inspector Drawer
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editUserTarget, setEditUserTarget] = useState(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState(null);
  const [resetPasswordTarget, setResetPasswordTarget] = useState(null);
  const [inspectUserTarget, setInspectUserTarget] = useState(null);

  const [teamFormOpen, setTeamFormOpen] = useState(false);
  const [editTeamTarget, setEditTeamTarget] = useState(null);
  const [teamMembersTarget, setTeamMembersTarget] = useState(null);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState(null);

  const buildUserQueryParams = useCallback(
    (overridePage = page) => ({
      page: overridePage,
      size: pageSize,
      sort: `${sortField},${sortDir}`,
      q: searchText.trim() || undefined,
      role: roleFilter !== ALL_SENTINEL ? roleFilter : undefined,
      teamId: teamFilter !== ALL_SENTINEL ? teamFilter : undefined,
      status: presenceFilter !== ALL_SENTINEL ? presenceFilter : undefined,
      active:
        accountFilter === "ACTIVE"
          ? true
          : accountFilter === "INACTIVE"
          ? false
          : undefined,
      pendingInvite: accountFilter === "PENDING" ? true : undefined,
      twoFactorEnabled:
        twoFaFilter === "ENABLED" ? true : twoFaFilter === "DISABLED" ? false : undefined,
      reportsToId:
        managerFilter !== ALL_SENTINEL && managerFilter !== UNASSIGNED_MGR_SENTINEL
          ? managerFilter
          : undefined,
      unassignedManager: managerFilter === UNASSIGNED_MGR_SENTINEL ? true : undefined,
    }),
    [
      page,
      pageSize,
      sortField,
      sortDir,
      searchText,
      roleFilter,
      teamFilter,
      presenceFilter,
      accountFilter,
      twoFaFilter,
      managerFilter,
    ]
  );

  const loadUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const res = await usersApi.list(buildUserQueryParams());
      const items = res.items || [];
      const total = res.total ?? items.length;
      setUsers(items);
      setTotalUsers(total);
      setTotalPages(Math.max(1, res.totalPages || 1));
      onTotalUsersChange?.(total);
    } catch (err) {
      toast.error(err?.message || "Failed to load users.");
    } finally {
      setIsLoadingUsers(false);
    }
  }, [buildUserQueryParams, onTotalUsersChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const refreshAll = useCallback(() => {
    onDataChanged?.();
    loadUsers();
  }, [onDataChanged, loadUsers]);

  const handleExportCsv = useCallback(async () => {
    try {
      const params = buildUserQueryParams(0);
      delete params.page;
      delete params.size;
      const blob = await usersApi.exportCsv(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `smoothsales-team-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 100);
      toast.success("Team directory CSV exported.");
    } catch (err) {
      toast.error(err?.message || "Failed to export CSV.");
    }
  }, [buildUserQueryParams]);

  useImperativeHandle(
    ref,
    () => ({
      openAddMember: () => {
        setEditUserTarget(null);
        setUserFormOpen(true);
      },
      openCreateTeam: () => {
        setEditTeamTarget(null);
        setTeamFormOpen(true);
      },
      exportCsv: handleExportCsv,
      refresh: refreshAll,
    }),
    [handleExportCsv, refreshAll]
  );

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchText.trim()) count++;
    if (roleFilter !== ALL_SENTINEL) count++;
    if (teamFilter !== ALL_SENTINEL) count++;
    if (accountFilter !== ALL_SENTINEL) count++;
    if (presenceFilter !== ALL_SENTINEL) count++;
    if (twoFaFilter !== ALL_SENTINEL) count++;
    if (managerFilter !== ALL_SENTINEL) count++;
    return count;
  }, [searchText, roleFilter, teamFilter, accountFilter, presenceFilter, twoFaFilter, managerFilter]);

  const clearAllFilters = () => {
    setSearchText("");
    setRoleFilter(ALL_SENTINEL);
    setTeamFilter(ALL_SENTINEL);
    setAccountFilter(ALL_SENTINEL);
    setPresenceFilter(ALL_SENTINEL);
    setTwoFaFilter(ALL_SENTINEL);
    setManagerFilter(ALL_SENTINEL);
    setPage(0);
  };

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
    setPage(0);
  };

  const handleToggleStatus = async (user) => {
    const nextActive = !user.active;
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, active: nextActive } : u)));
    try {
      await usersApi.setStatus(user.id, nextActive);
      toast.success(`${user.fullName} ${nextActive ? "activated" : "deactivated"}.`);
      onDataChanged?.();
    } catch (err) {
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, active: !nextActive } : u)));
      toast.error(err?.message || "Failed to update status.");
    }
  };

  const handleToggle2fa = async (user) => {
    const next2fa = !user.twoFactorEnabled;
    try {
      await usersApi.set2fa(user.id, next2fa);
      toast.success(`2FA ${next2fa ? "enabled" : "disabled"} for ${user.fullName}.`);
      refreshAll();
    } catch (err) {
      toast.error(err?.message || "Failed to update 2FA setting.");
    }
  };

  const handleResendInvite = async (user) => {
    try {
      await usersApi.resendInvite(user.id);
      toast.success(`Invitation resent to ${user.email}.`);
    } catch (err) {
      toast.error(err?.message || "Could not resend invitation.");
    }
  };

  const allOnPageSelected = users.length > 0 && users.every((u) => selectedIds.has(u.id));

  const toggleSelectAllOnPage = (checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) users.forEach((u) => next.add(u.id));
      else users.forEach((u) => next.delete(u.id));
      return next;
    });
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runBulkAction = async (action, extra = {}) => {
    if (selectedIds.size === 0) return;
    setIsBulkRunning(true);
    try {
      await usersApi.bulk({
        action,
        userIds: Array.from(selectedIds),
        ...extra,
      });
      toast.success(`Bulk action applied to ${selectedIds.size} member(s).`);
      setSelectedIds(new Set());
      setBulkTeamTarget("");
      setBulkRoleTarget("");
      refreshAll();
    } catch (err) {
      toast.error(err?.message || "Bulk operation failed.");
    } finally {
      setIsBulkRunning(false);
    }
  };

  const departments = useMemo(() => {
    return Array.from(new Set(teams.map((t) => t.department).filter(Boolean)));
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return teams.filter((t) => {
      if (teamStatusFilter === "ACTIVE" && !t.active) return false;
      if (teamStatusFilter === "INACTIVE" && t.active) return false;
      if (teamDeptFilter !== ALL_SENTINEL && t.department !== teamDeptFilter) return false;
      if (!q) return true;
      return (
        t.name?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.department?.toLowerCase().includes(q) ||
        t.managerName?.toLowerCase().includes(q)
      );
    });
  }, [teams, teamSearch, teamStatusFilter, teamDeptFilter]);

  const handleToggleTeamStatus = async (team) => {
    try {
      await teamsApi.setStatus(team.id, !team.active);
      toast.success(`${team.name} ${!team.active ? "activated" : "paused"}.`);
      onDataChanged?.();
    } catch (err) {
      toast.error(err?.message || "Failed to update team status.");
    }
  };

  return (
    <>
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="bg-muted/60 p-1 border border-border inline-flex">
            <TabsTrigger value="users" className="text-xs font-medium gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Directory ({totalUsers})
            </TabsTrigger>
            <TabsTrigger value="teams" className="text-xs font-medium gap-1.5">
              <UsersRound className="h-3.5 w-3.5" />
              Teams &amp; Pods ({teams.length})
            </TabsTrigger>
            <TabsTrigger value="hierarchy" className="text-xs font-medium gap-1.5">
              <GitBranch className="h-3.5 w-3.5" />
              Org Hierarchy
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 1. USERS DIRECTORY TAB */}
        <TabsContent value="users" className="m-0 space-y-4">
          <Card className="p-3.5 bg-card border border-border rounded-xl shadow-none">
            <div role="search" className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[210px]">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  aria-label="Search team directory"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search name, email, phone, or designation..."
                  className="h-9 pl-8 text-xs bg-background"
                />
              </div>

              <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by role" className="h-9 w-[145px] text-xs bg-background">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Roles</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.name} className="text-xs">
                      {getRoleDisplayLabel(r.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={teamFilter} onValueChange={(v) => { setTeamFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by team" className="h-9 w-[155px] text-xs bg-background">
                  <SelectValue placeholder="All Teams" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Teams</SelectItem>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)} className="text-xs">
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={accountFilter} onValueChange={(v) => { setAccountFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by account state" className="h-9 w-[145px] text-xs bg-background">
                  <SelectValue placeholder="Account Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Accounts</SelectItem>
                  <SelectItem value="ACTIVE" className="text-xs">Active Only</SelectItem>
                  <SelectItem value="INACTIVE" className="text-xs">Deactivated</SelectItem>
                  <SelectItem value="PENDING" className="text-xs">Pending Invite</SelectItem>
                </SelectContent>
              </Select>

              <Select value={presenceFilter} onValueChange={(v) => { setPresenceFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by live presence" className="h-9 w-[135px] text-xs bg-background">
                  <SelectValue placeholder="All Presence" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Presence</SelectItem>
                  {Object.entries(PRESENCE_META).map(([key, meta]) => (
                    <SelectItem key={key} value={key} className="text-xs">
                      {meta.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={twoFaFilter} onValueChange={(v) => { setTwoFaFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by 2FA" className="h-9 w-[130px] text-xs bg-background">
                  <SelectValue placeholder="2FA Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">2FA: Any</SelectItem>
                  <SelectItem value="ENABLED" className="text-xs">2FA Enabled</SelectItem>
                  <SelectItem value="DISABLED" className="text-xs">2FA Off</SelectItem>
                </SelectContent>
              </Select>

              <Select value={managerFilter} onValueChange={(v) => { setManagerFilter(v); setPage(0); }}>
                <SelectTrigger aria-label="Filter by manager" className="h-9 w-[160px] text-xs bg-background">
                  <SelectValue placeholder="Reports To" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">Any Manager</SelectItem>
                  <SelectItem value={UNASSIGNED_MGR_SENTINEL} className="text-xs">Top-Level (No Manager)</SelectItem>
                  {allUsers.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                      {u.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {activeFiltersCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                >
                  <FilterX className="h-3.5 w-3.5" />
                  Reset ({activeFiltersCount})
                </Button>
              )}
            </div>
          </Card>

          {/* Bulk Action Bar */}
          {selectedIds.size > 0 && canEditUser && (
            <Card className="p-3 bg-primary/5 border border-primary/25 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs shadow-none">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Badge className="tabular">{selectedIds.size} selected</Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setSelectedIds(new Set())}
                >
                  Clear
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" disabled={isBulkRunning} onClick={() => runBulkAction("ACTIVATE")} className="h-7 text-xs bg-card">
                  Activate
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={isBulkRunning} onClick={() => runBulkAction("DEACTIVATE")} className="h-7 text-xs bg-card">
                  Deactivate
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={isBulkRunning} onClick={() => runBulkAction("ENABLE_2FA")} className="h-7 text-xs bg-card">
                  Enable 2FA
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={isBulkRunning} onClick={() => runBulkAction("DISABLE_2FA")} className="h-7 text-xs bg-card">
                  Disable 2FA
                </Button>

                {teams.length > 0 && (
                  <Select
                    value={bulkTeamTarget}
                    onValueChange={(teamId) => {
                      if (!window.confirm(`Assign ${selectedIds.size} member(s) to this team?`)) return;
                      setBulkTeamTarget(teamId);
                      runBulkAction("ASSIGN_TEAM", { teamId });
                    }}
                  >
                    <SelectTrigger className="h-7 w-[145px] text-xs bg-card">
                      <SelectValue placeholder="Assign Team..." />
                    </SelectTrigger>
                    <SelectContent>
                      {teams.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)} className="text-xs">
                          + {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {roles.length > 0 && (
                  <Select
                    value={bulkRoleTarget}
                    onValueChange={(role) => {
                      if (!window.confirm(`Change role for ${selectedIds.size} member(s)?`)) return;
                      setBulkRoleTarget(role);
                      runBulkAction("ASSIGN_ROLE", { role });
                    }}
                  >
                    <SelectTrigger className="h-7 w-[145px] text-xs bg-card">
                      <SelectValue placeholder="Change Role..." />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={r.name} className="text-xs">
                          Set {getRoleDisplayLabel(r.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </Card>
          )}

          {/* Directory Table / Cards */}
          {isLoadingUsers ? (
            <Card className="py-16 flex items-center justify-center gap-2 text-xs text-muted-foreground shadow-none">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading team directory...
            </Card>
          ) : users.length === 0 ? (
            <Card className="py-14 px-6 text-center space-y-3 border-dashed shadow-none">
              <Users className="h-7 w-7 text-muted-foreground mx-auto opacity-60" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">No matching members found</p>
                <p className="text-xs text-muted-foreground">
                  {activeFiltersCount > 0
                    ? "Try adjusting or clearing your active filters."
                    : "Invite or add your first sales representative to get started."}
                </p>
              </div>
              {activeFiltersCount > 0 ? (
                <Button type="button" variant="outline" size="sm" onClick={clearAllFilters} className="text-xs">
                  Clear Filters
                </Button>
              ) : (
                canCreateUser && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEditUserTarget(null);
                      setUserFormOpen(true);
                    }}
                    className="text-xs gap-1.5"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Member
                  </Button>
                )
              )}
            </Card>
          ) : (
            <>
              <Card className="hidden md:block bg-card border border-border rounded-xl overflow-hidden shadow-none">
                <div tabIndex={0} role="region" aria-label="Team members directory" className="overflow-x-auto">
                  <table className="w-full caption-bottom text-xs min-w-[960px]">
                    <caption className="sr-only">Workspace team members directory with role, teams, presence, and controls</caption>
                    <thead className="bg-muted/45 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                      <tr>
                        <th scope="col" className="py-2.5 px-3 w-10">
                          <Checkbox
                            aria-label="Select all users on page"
                            checked={allOnPageSelected}
                            onCheckedChange={toggleSelectAllOnPage}
                          />
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortField === "firstName" ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                          className="text-left font-semibold"
                        >
                          <button
                            type="button"
                            onClick={() => handleSort("firstName")}
                            className="w-full flex items-center gap-1.5 py-2.5 px-3 text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span>Member</span>
                            <SortIcon active={sortField === "firstName"} dir={sortDir} />
                          </button>
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">Role &amp; Title</th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">Teams</th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">Reports To</th>
                        <th
                          scope="col"
                          aria-sort={sortField === "lastSeenAt" ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                          className="text-left font-semibold"
                        >
                          <button
                            type="button"
                            onClick={() => handleSort("lastSeenAt")}
                            className="w-full flex items-center gap-1.5 py-2.5 px-3 text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span>Presence</span>
                            <SortIcon active={sortField === "lastSeenAt"} dir={sortDir} />
                          </button>
                        </th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">Leads</th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">2FA</th>
                        <th scope="col" className="py-2.5 px-3 text-left font-semibold">Active</th>
                        <th scope="col" className="py-2.5 px-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {users.map((u) => {
                        const presence = PRESENCE_META[u.status] || PRESENCE_META.OFFLINE;
                        const primaryRole = resolveUserPrimaryRole(u);
                        const roleList = u.rolesList?.length
                          ? u.rolesList
                          : primaryRole
                          ? [{ id: primaryRole, name: primaryRole }]
                          : [];
                        return (
                          <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                            <td className="py-2.5 px-3">
                              <Checkbox
                                aria-label={`Select ${u.fullName}`}
                                checked={selectedIds.has(u.id)}
                                onCheckedChange={() => toggleSelectRow(u.id)}
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Avatar className="h-8 w-8 border border-border shrink-0">
                                  <AvatarFallback className="text-[10px] font-bold bg-primary text-primary-foreground">
                                    {getInitials(u.fullName)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setInspectUserTarget(u)}
                                      className="font-semibold text-foreground hover:text-primary truncate text-left"
                                    >
                                      {u.fullName}
                                    </button>
                                    {u.pendingInvite && (
                                      <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-amber-300 bg-amber-50 text-amber-700">
                                        Pending
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground font-mono truncate">{u.email}</div>
                                  {u.phone && <div className="text-[10px] text-muted-foreground font-mono">{u.phone}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap gap-1">
                                  {roleList.map((r) => (
                                    <span
                                      key={r.id || r.name}
                                      className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border", getRoleBadgeClass(r.name))}
                                    >
                                      {getRoleDisplayLabel(r.name)}
                                    </span>
                                  ))}
                                </div>
                                {u.designation && (
                                  <p className="text-[11px] text-muted-foreground truncate max-w-[160px]">{u.designation}</p>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              {u.teams?.length ? (
                                <div className="flex flex-wrap gap-1 max-w-[170px]">
                                  {u.teams.slice(0, 2).map((t) => (
                                    <span
                                      key={t.id}
                                      className={cn("px-1.5 py-0.5 rounded text-[10px] font-medium border", getTeamColorOption(t.color).pill)}
                                    >
                                      {t.name}
                                    </span>
                                  ))}
                                  {u.teams.length > 2 && (
                                    <Badge variant="outline" className="text-[9px] px-1">+{u.teams.length - 2}</Badge>
                                  )}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">{u.reportsToName || "—"}</td>
                            <td className="py-2.5 px-3">
                              <div className="space-y-0.5">
                                <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-semibold", presence.badgeClass)}>
                                  <span className={cn("h-1.5 w-1.5 rounded-full", presence.dotClass)} />
                                  {presence.label}
                                </span>
                                <div className="text-[10px] text-muted-foreground tabular">{formatRelativeTime(u.lastSeenAt)}</div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 tabular font-semibold text-foreground">{u.openLeadsCount ?? 0}</td>
                            <td className="py-2.5 px-3">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[10px]",
                                  u.twoFactorEnabled
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                                    : "text-muted-foreground"
                                )}
                              >
                                {u.twoFactorEnabled ? "On" : "Off"}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3">
                              <Switch
                                aria-label={`Toggle active status for ${u.fullName}`}
                                checked={u.active}
                                disabled={!canEditUser}
                                onCheckedChange={() => handleToggleStatus(u)}
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <UserRowActionMenu
                                u={u}
                                canCreateUser={canCreateUser}
                                canEditUser={canEditUser}
                                canDeleteUser={canDeleteUser}
                                onInspect={setInspectUserTarget}
                                onEdit={(target) => {
                                  setEditUserTarget(target);
                                  setUserFormOpen(true);
                                }}
                                onResendInvite={handleResendInvite}
                                onResetPassword={setResetPasswordTarget}
                                onToggle2fa={handleToggle2fa}
                                onToggleStatus={handleToggleStatus}
                                onDelete={setDeleteUserTarget}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Mobile Card Stack (< 768px) with full action parity */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {users.map((u) => {
                  const presence = PRESENCE_META[u.status] || PRESENCE_META.OFFLINE;
                  const primaryRole = resolveUserPrimaryRole(u);
                  return (
                    <Card key={u.id} className="p-3.5 border border-border bg-card space-y-3 text-xs shadow-none">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Checkbox
                            aria-label={`Select ${u.fullName}`}
                            checked={selectedIds.has(u.id)}
                            onCheckedChange={() => toggleSelectRow(u.id)}
                          />
                          <Avatar className="h-9 w-9 border border-border shrink-0">
                            <AvatarFallback className="text-xs font-bold bg-primary text-primary-foreground">
                              {getInitials(u.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setInspectUserTarget(u)}
                              className="font-bold text-foreground truncate text-left block"
                            >
                              {u.fullName}
                            </button>
                            <p className="text-[11px] text-muted-foreground font-mono truncate">{u.email}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Switch
                            aria-label={`Toggle active status for ${u.fullName}`}
                            checked={u.active}
                            disabled={!canEditUser}
                            onCheckedChange={() => handleToggleStatus(u)}
                          />
                          <UserRowActionMenu
                            u={u}
                            canCreateUser={canCreateUser}
                            canEditUser={canEditUser}
                            canDeleteUser={canDeleteUser}
                            onInspect={setInspectUserTarget}
                            onEdit={(target) => {
                              setEditUserTarget(target);
                              setUserFormOpen(true);
                            }}
                            onResendInvite={handleResendInvite}
                            onResetPassword={setResetPasswordTarget}
                            onToggle2fa={handleToggle2fa}
                            onToggleStatus={handleToggleStatus}
                            onDelete={setDeleteUserTarget}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {primaryRole && (
                          <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border", getRoleBadgeClass(primaryRole))}>
                            {getRoleDisplayLabel(primaryRole)}
                          </span>
                        )}
                        <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold", presence.badgeClass)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", presence.dotClass)} />
                          {presence.label}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[9px]",
                            u.twoFactorEnabled ? "border-emerald-300 text-emerald-700" : "text-muted-foreground"
                          )}
                        >
                          2FA {u.twoFactorEnabled ? "On" : "Off"}
                        </Badge>
                        {u.pendingInvite && (
                          <Badge variant="outline" className="text-[9px] border-amber-300 bg-amber-50 text-amber-700">
                            Pending
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] tabular ml-auto">
                          {u.openLeadsCount ?? 0} leads
                        </Badge>
                      </div>

                      {u.teams?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {u.teams.map((t) => (
                            <span
                              key={t.id}
                              className={cn("px-1.5 py-0.5 rounded text-[10px] font-medium border", getTeamColorOption(t.color).pill)}
                            >
                              {t.name}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-border/70">
                        <span className="text-[11px] text-muted-foreground truncate">
                          {u.reportsToName ? `Reports to ${u.reportsToName}` : "Top-level"}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setInspectUserTarget(u)}>
                            Inspect
                          </Button>
                          {canEditUser && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setEditUserTarget(u);
                                setUserFormOpen(true);
                              }}
                            >
                              Edit
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="tabular">
                  Showing {users.length} of {totalUsers} member(s) • Page {page + 1} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Select
                    value={String(pageSize)}
                    onValueChange={(val) => {
                      setPageSize(Number(val));
                      setPage(0);
                    }}
                  >
                    <SelectTrigger aria-label="Rows per page" className="h-8 w-[100px] text-xs bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[15, 25, 50, 100].map((s) => (
                        <SelectItem key={s} value={String(s)} className="text-xs">
                          {s} / page
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm" className="h-8 px-2" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-8 px-2" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </TabsContent>

        {/* 2. TEAMS & PODS TAB */}
        <TabsContent value="teams" className="m-0 space-y-4">
          <Card className="p-3.5 bg-card border border-border rounded-xl shadow-none">
            <div role="search" className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  aria-label="Search teams"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team name, department, or lead..."
                  className="h-9 pl-8 text-xs bg-background"
                />
              </div>

              <Select value={teamDeptFilter} onValueChange={setTeamDeptFilter}>
                <SelectTrigger aria-label="Filter teams by department" className="h-9 w-[160px] text-xs bg-background">
                  <SelectValue placeholder="All Departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d} value={d} className="text-xs">{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={teamStatusFilter} onValueChange={setTeamStatusFilter}>
                <SelectTrigger aria-label="Filter teams by status" className="h-9 w-[135px] text-xs bg-background">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Status</SelectItem>
                  <SelectItem value="ACTIVE" className="text-xs">Active</SelectItem>
                  <SelectItem value="INACTIVE" className="text-xs">Paused</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Card>

          {isLoadingMeta ? (
            <Card className="py-16 flex items-center justify-center gap-2 text-xs text-muted-foreground shadow-none">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading teams...
            </Card>
          ) : filteredTeams.length === 0 ? (
            <Card className="py-14 px-6 text-center space-y-3 border-dashed shadow-none">
              <UsersRound className="h-7 w-7 text-muted-foreground mx-auto opacity-60" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-foreground">No matching teams found</p>
                <p className="text-xs text-muted-foreground">
                  Create sales teams and pods for lead distribution rules, calling campaigns, and team-scoped visibility.
                </p>
              </div>
              {canCreateTeam && teams.length === 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditTeamTarget(null);
                    setTeamFormOpen(true);
                  }}
                  className="text-xs gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create First Team
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredTeams.map((team) => {
                const colorOpt = getTeamColorOption(team.color);
                const targetLeads = team.targetMonthlyLeads || 0;
                const leadPct = targetLeads > 0 ? Math.min(100, Math.round(((team.openLeadsCount || 0) / targetLeads) * 100)) : 0;
                return (
                  <Card key={team.id} className="p-4 bg-card border border-border rounded-xl flex flex-col justify-between gap-4 shadow-none">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", colorOpt.dot)} />
                            <h3 className="font-heading font-bold text-sm text-foreground truncate">{team.name}</h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {team.department && (
                              <span className={cn("px-1.5 py-0.5 rounded border text-[10px] font-semibold", colorOpt.pill)}>
                                {team.department}
                              </span>
                            )}
                            <Badge variant={team.active ? "outline" : "secondary"} className="text-[10px]">
                              {team.active ? "Active" : "Paused"}
                            </Badge>
                          </div>
                        </div>

                        {canEditTeam && (
                          <Switch
                            aria-label={`Toggle active state for ${team.name}`}
                            checked={team.active}
                            onCheckedChange={() => handleToggleTeamStatus(team)}
                          />
                        )}
                      </div>

                      {team.description && <p className="text-xs text-muted-foreground line-clamp-2">{team.description}</p>}

                      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-muted/35 border border-border text-xs">
                        <div>
                          <p className="text-[10px] text-muted-foreground">Members</p>
                          <p className="font-bold text-foreground tabular">{team.memberCount || 0}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Active Reps</p>
                          <p className="font-bold text-foreground tabular">{team.activeMemberCount || 0}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Open Leads</p>
                          <p className="font-bold text-foreground tabular">{team.openLeadsCount || 0}</p>
                        </div>
                      </div>

                      {targetLeads > 0 && (
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between text-muted-foreground tabular">
                            <span>Monthly Load vs Target</span>
                            <span>{team.openLeadsCount || 0} / {targetLeads}</span>
                          </div>
                          <Progress value={leadPct} className="h-1.5" />
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] pt-1">
                        <span className="text-muted-foreground truncate">
                          Lead: <strong className="text-foreground">{team.managerName || "Unassigned"}</strong>
                        </span>
                        <div className="flex -space-x-1.5 overflow-hidden">
                          {(team.members || []).slice(0, 4).map((m) => (
                            <Avatar key={m.id} className="h-6 w-6 border-2 border-card">
                              <AvatarFallback className="text-[9px] font-bold bg-primary text-primary-foreground">
                                {getInitials(m.fullName)}
                              </AvatarFallback>
                            </Avatar>
                          ))}
                          {(team.members?.length || 0) > 4 && (
                            <span className="h-6 px-1.5 rounded-full bg-muted border border-border text-[9px] font-semibold flex items-center">
                              +{team.members.length - 4}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-primary"
                        onClick={() => {
                          setTeamFilter(String(team.id));
                          setPage(0);
                          onTabChange?.("users");
                        }}
                      >
                        Filter Users
                      </Button>

                      <div className="flex items-center gap-1.5">
                        {canEditTeam && (
                          <>
                            <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-xs" onClick={() => setTeamMembersTarget(team)}>
                              Members
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              aria-label={`Edit ${team.name}`}
                              className="h-7 px-2 text-xs"
                              onClick={() => {
                                setEditTeamTarget(team);
                                setTeamFormOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {canDeleteTeam && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-label={`Delete ${team.name}`}
                            className="h-7 px-2 text-xs text-destructive border-destructive/30 hover:bg-destructive/5"
                            onClick={() => setDeleteTeamTarget(team)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* 3. ORG HIERARCHY TREE TAB */}
        <TabsContent value="hierarchy" className="m-0">
          <OrgHierarchyTree
            users={allUsers}
            hierarchyMode={stats?.hierarchyMode || "HIERARCHICAL"}
            canEdit={canEditUser}
            onInspect={setInspectUserTarget}
            onEdit={(u) => {
              setEditUserTarget(u);
              setUserFormOpen(true);
            }}
            onOpenPolicies={onOpenPolicies}
          />
        </TabsContent>
      </Tabs>

      {/* Modals & Drawer */}
      <UserFormDialog
        open={userFormOpen}
        onOpenChange={setUserFormOpen}
        editUser={editUserTarget}
        roles={roles}
        teams={teams}
        allUsers={allUsers}
        onSaved={refreshAll}
      />

      <DeleteUserDialog
        user={deleteUserTarget}
        open={Boolean(deleteUserTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteUserTarget(null);
        }}
        allUsers={allUsers}
        onDeleted={refreshAll}
      />

      <ResetPasswordDialog
        user={resetPasswordTarget}
        open={Boolean(resetPasswordTarget)}
        onOpenChange={(v) => {
          if (!v) setResetPasswordTarget(null);
        }}
      />

      <TeamFormDialog
        open={teamFormOpen}
        onOpenChange={setTeamFormOpen}
        editTeam={editTeamTarget}
        allUsers={allUsers}
        onSaved={refreshAll}
      />

      <TeamMembersDialog
        team={teamMembersTarget}
        open={Boolean(teamMembersTarget)}
        onOpenChange={(v) => {
          if (!v) setTeamMembersTarget(null);
        }}
        allUsers={allUsers}
        onSaved={refreshAll}
      />

      <DeleteTeamDialog
        team={deleteTeamTarget}
        open={Boolean(deleteTeamTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteTeamTarget(null);
        }}
        onDeleted={refreshAll}
      />

      <MemberDetailSheet
        user={inspectUserTarget}
        open={Boolean(inspectUserTarget)}
        onOpenChange={(v) => {
          if (!v) setInspectUserTarget(null);
        }}
        canEdit={canEditUser}
        onEdit={(u) => {
          setInspectUserTarget(null);
          setEditUserTarget(u);
          setUserFormOpen(true);
        }}
        onResetPassword={(u) => setResetPasswordTarget(u)}
        onResendInvite={handleResendInvite}
      />
    </>
  );
});
