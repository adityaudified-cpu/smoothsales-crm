"use client";

import React, { useImperativeHandle, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Activity,
  Copy,
  Grid3X3,
  Loader2,
  Lock,
  Pencil,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  getInitials,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  resolveUserPrimaryRole,
} from "@/components/teams/team-ui-helpers";
import { RbacAuditFeed } from "@/components/teams/rbac-audit-feed";
import {
  getReassignmentMeta,
  getVisibilityMeta,
  isSystemRole,
} from "@/components/permissions/perm-ui-helpers";
import { RoleFormDialog } from "@/components/permissions/role-form-dialog";
import { RoleCloneDialog } from "@/components/permissions/role-clone-dialog";
import { RoleMembersDialog } from "@/components/permissions/role-members-dialog";
import { DeleteRoleDialog } from "@/components/permissions/delete-role-dialog";
import { PermissionMatrix } from "@/components/permissions/permission-matrix";
import { AccessPoliciesPanel } from "@/components/permissions/access-policies-panel";

const ALL_SENTINEL = "__all__";

export const PermissionsSectionPanel = React.forwardRef(function PermissionsSectionPanel(
  {
    activeTab = "roles",
    onTabChange,
    roles = [],
    catalog = [],
    allUsers = [],
    isLoading = false,
    canCreateRole,
    canEditRole,
    canDeleteRole,
    canAssignMembers,
    canEditSettings,
    canViewAudit,
    onDataChanged,
  },
  ref
) {
  // Filters
  const [roleSearch, setRoleSearch] = useState("");
  const [roleTypeFilter, setRoleTypeFilter] = useState(ALL_SENTINEL);
  const [scopeFilter, setScopeFilter] = useState(ALL_SENTINEL);

  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [assignmentRoleFilter, setAssignmentRoleFilter] = useState(ALL_SENTINEL);
  const [reassigningUserId, setReassigningUserId] = useState(null);

  // Modals
  const [roleFormOpen, setRoleFormOpen] = useState(false);
  const [editRoleTarget, setEditRoleTarget] = useState(null);
  const [cloneRoleTarget, setCloneRoleTarget] = useState(null);
  const [membersRoleTarget, setMembersRoleTarget] = useState(null);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState(null);

  useImperativeHandle(
    ref,
    () => ({
      openCreateRole: () => {
        setEditRoleTarget(null);
        setRoleFormOpen(true);
      },
    }),
    []
  );

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return roles.filter((r) => {
      const system = isSystemRole(r);
      if (roleTypeFilter === "SYSTEM" && !system) return false;
      if (roleTypeFilter === "CUSTOM" && system) return false;
      if (scopeFilter !== ALL_SENTINEL && r.visibilityScope !== scopeFilter) return false;
      if (!q) return true;
      return (
        r.name?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        (r.permissions || []).some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [roles, roleSearch, roleTypeFilter, scopeFilter]);

  const filteredAssignments = useMemo(() => {
    const q = assignmentSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      const primaryRole = resolveUserPrimaryRole(u);
      if (
        assignmentRoleFilter !== ALL_SENTINEL &&
        primaryRole.toUpperCase() !== assignmentRoleFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        primaryRole.toLowerCase().includes(q)
      );
    });
  }, [allUsers, assignmentSearch, assignmentRoleFilter]);

  const handleInlineRoleReassign = async (user, newRoleId) => {
    if (!canAssignMembers || !newRoleId) return;
    setReassigningUserId(user.id);
    try {
      await rolesApi.assignMembers(newRoleId, {
        userIds: [user.id],
        mode: "SET_PRIMARY",
      });
      const roleObj = roles.find((r) => String(r.id) === String(newRoleId));
      toast.success(`Assigned ${getRoleDisplayLabel(roleObj?.name)} to ${user.fullName}.`);
      onDataChanged?.();
    } catch (err) {
      toast.error(err?.message || "Failed to update role assignment.");
    } finally {
      setReassigningUserId(null);
    }
  };

  return (
    <>
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full space-y-4">
        <div className="overflow-x-auto pb-1">
          <TabsList className="bg-muted/60 p-1 border border-border inline-flex">
            <TabsTrigger value="roles" className="text-xs font-medium gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              Roles Directory ({roles.length})
            </TabsTrigger>
            <TabsTrigger value="matrix" className="text-xs font-medium gap-1.5">
              <Grid3X3 className="h-3.5 w-3.5" />
              Permission Matrix
            </TabsTrigger>
            <TabsTrigger value="assignments" className="text-xs font-medium gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Member Assignments ({allUsers.length})
            </TabsTrigger>
            <TabsTrigger value="policies" className="text-xs font-medium gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Policies &amp; Audit
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 1. ROLES DIRECTORY TAB */}
        <TabsContent value="roles" className="m-0 space-y-4">
          <Card className="p-3.5 bg-card border border-border rounded-xl shadow-none">
            <div role="search" className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  aria-label="Search roles"
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Search role name, description, or permission key..."
                  className="h-9 pl-8 text-xs bg-background"
                />
              </div>

              <Select value={roleTypeFilter} onValueChange={setRoleTypeFilter}>
                <SelectTrigger aria-label="Filter role type" className="h-9 w-[150px] text-xs bg-background">
                  <SelectValue placeholder="All Role Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Role Types</SelectItem>
                  <SelectItem value="SYSTEM" className="text-xs">Built-In System</SelectItem>
                  <SelectItem value="CUSTOM" className="text-xs">Workspace Custom</SelectItem>
                </SelectContent>
              </Select>

              <Select value={scopeFilter} onValueChange={setScopeFilter}>
                <SelectTrigger aria-label="Filter visibility scope" className="h-9 w-[170px] text-xs bg-background">
                  <SelectValue placeholder="All Visibility Scopes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Scopes</SelectItem>
                  <SelectItem value="ALL" className="text-xs">All Workspace Leads</SelectItem>
                  <SelectItem value="HIERARCHY" className="text-xs">Reporting Hierarchy</SelectItem>
                  <SelectItem value="TEAM" className="text-xs">Assigned Team(s)</SelectItem>
                  <SelectItem value="OWN" className="text-xs">Own Assigned Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Card>

          {isLoading ? (
            <Card className="py-16 flex items-center justify-center gap-2 text-xs text-muted-foreground shadow-none">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading roles and permissions...
            </Card>
          ) : filteredRoles.length === 0 ? (
            <Card className="py-14 px-6 text-center space-y-3 border-dashed shadow-none">
              <ShieldCheck className="h-7 w-7 text-muted-foreground mx-auto opacity-60" />
              <p className="text-sm font-bold text-foreground">No matching roles</p>
              <p className="text-xs text-muted-foreground">Adjust your filters or create a custom role for your team.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRoles.map((role) => {
                const locked = isSystemRole(role);
                const permCount = role.permissions?.length || 0;
                const visMeta = getVisibilityMeta(role.visibilityScope || "HIERARCHY");
                const reassignMeta = getReassignmentMeta(role.reassignmentScope || "OWN_TEAM");

                return (
                  <Card
                    key={role.id}
                    className={cn(
                      "p-5 bg-card border rounded-xl flex flex-col justify-between transition-colors shadow-none",
                      locked ? "border-border/80" : "border-border hover:border-primary/40"
                    )}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-border">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-heading font-extrabold text-base text-foreground">
                              {getRoleDisplayLabel(role.name)}
                            </h3>
                            <span className="text-[10px] font-mono text-muted-foreground">({role.name})</span>
                            {locked ? (
                              <Badge variant="outline" className="text-[10px] gap-1 bg-muted text-muted-foreground font-semibold">
                                <Lock className="h-3 w-3" />
                                System
                              </Badge>
                            ) : (
                              <span className={cn("px-1.5 py-0.5 rounded border text-[10px] font-semibold", getRoleBadgeClass(role.name, role.color))}>
                                Custom Role
                              </span>
                            )}
                            {role.require2fa && (
                              <Badge variant="outline" className="text-[10px] border-amber-300 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                                2FA Required
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {role.description || "Custom workspace access role."}
                          </p>
                        </div>

                        <div className="text-right shrink-0 px-2.5 py-1 rounded-lg bg-muted/40 border border-border">
                          <p className="text-sm font-extrabold text-foreground tabular leading-tight">{role.memberCount ?? 0}</p>
                          <p className="text-[10px] text-muted-foreground">members</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
                          <p className="text-[10px] text-muted-foreground">Data Visibility</p>
                          <p className="font-semibold text-foreground mt-0.5 truncate">{visMeta.label}</p>
                        </div>
                        <div className="p-2.5 rounded-lg bg-muted/30 border border-border">
                          <p className="text-[10px] text-muted-foreground">Lead Reassignment</p>
                          <p className="font-semibold text-foreground mt-0.5 truncate">{reassignMeta.label}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-semibold">Granted Permissions</span>
                          <span className="font-mono tabular">{permCount} keys</span>
                        </div>
                        {permCount > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {(role.permissions || []).slice(0, 8).map((p) => (
                              <span
                                key={p}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-muted border border-border text-muted-foreground font-mono"
                              >
                                {p}
                              </span>
                            ))}
                            {permCount > 8 && (
                              <button
                                type="button"
                                onClick={() => onTabChange?.("matrix")}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20 text-primary font-semibold hover:underline"
                              >
                                +{permCount - 8} in matrix
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground italic">No permissions assigned yet.</p>
                        )}
                      </div>

                      {locked && (
                        <div className="p-2.5 rounded-lg bg-muted/40 border border-border flex items-start gap-2 text-[11px] text-muted-foreground">
                          <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>
                            System roles are protected globally. Use <strong>Clone</strong> to create a customizable workspace variant.
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 mt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setMembersRoleTarget(role)}
                        className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Members ({role.memberCount ?? 0})
                      </Button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {canCreateRole && (
                          <Button type="button" size="sm" variant="outline" onClick={() => setCloneRoleTarget(role)} className="h-8 text-xs gap-1.5">
                            <Copy className="h-3.5 w-3.5" />
                            Clone
                          </Button>
                        )}

                        {!locked && canDeleteRole && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setDeleteRoleTarget(role)}
                            className="h-8 text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        )}

                        {!locked && canEditRole && (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setEditRoleTarget(role);
                              setRoleFormOpen(true);
                            }}
                            className="h-8 text-xs gap-1.5 bg-primary text-primary-foreground font-semibold"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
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

        {/* 2. PERMISSION MATRIX TAB */}
        <TabsContent value="matrix" className="m-0">
          <PermissionMatrix
            roles={roles}
            catalog={catalog}
            canEdit={canEditRole}
            canCreate={canCreateRole}
            onCloneRole={(role) => setCloneRoleTarget(role)}
            onSaved={onDataChanged}
          />
        </TabsContent>

        {/* 3. MEMBER ASSIGNMENTS TAB */}
        <TabsContent value="assignments" className="m-0 space-y-4">
          <Card className="p-3.5 bg-card border border-border rounded-xl shadow-none">
            <div role="search" className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="search"
                  aria-label="Search assigned users"
                  value={assignmentSearch}
                  onChange={(e) => setAssignmentSearch(e.target.value)}
                  placeholder="Search user name, email, or designation..."
                  className="h-9 pl-8 text-xs bg-background"
                />
              </div>

              <Select value={assignmentRoleFilter} onValueChange={setAssignmentRoleFilter}>
                <SelectTrigger aria-label="Filter assignments by role" className="h-9 w-[170px] text-xs bg-background">
                  <SelectValue placeholder="All Roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_SENTINEL} className="text-xs">All Roles</SelectItem>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={String(r.name).toUpperCase()} className="text-xs">
                      {getRoleDisplayLabel(r.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Card>

          {/* Desktop Role Assignments Table */}
          <Card className="hidden md:block border border-border bg-card rounded-xl overflow-hidden shadow-none">
            <div tabIndex={0} role="region" aria-label="Member role assignments" className="overflow-x-auto">
              <table className="w-full text-xs min-w-[700px]">
                <caption className="sr-only">Workspace user role assignments and effective permission scopes</caption>
                <thead className="bg-muted/45 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border">
                  <tr>
                    <th scope="col" className="py-2.5 px-4 text-left">Member</th>
                    <th scope="col" className="py-2.5 px-4 text-left">Current Role</th>
                    <th scope="col" className="py-2.5 px-4 text-left">Visibility Scope</th>
                    <th scope="col" className="py-2.5 px-4 text-left">Teams</th>
                    <th scope="col" className="py-2.5 px-4 text-right">Reassign Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredAssignments.map((u) => {
                    const primaryRoleName = resolveUserPrimaryRole(u);
                    const matchedRole = roles.find(
                      (r) => String(r.name).toUpperCase() === primaryRoleName.toUpperCase()
                    );
                    const vis = getVisibilityMeta(matchedRole?.visibilityScope || "HIERARCHY");
                    return (
                      <tr key={u.id} className="hover:bg-muted/25 transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-7 w-7 border border-border">
                              <AvatarFallback className="text-[10px] font-bold bg-primary text-primary-foreground">
                                {getInitials(u.fullName)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground truncate">{u.fullName}</p>
                              <p className="text-[11px] text-muted-foreground font-mono truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          {primaryRoleName ? (
                            <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border", getRoleBadgeClass(primaryRoleName))}>
                              {getRoleDisplayLabel(primaryRoleName)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-muted-foreground">{vis.label}</td>
                        <td className="py-2.5 px-4">
                          {u.teams?.length ? u.teams.map((t) => t.name).join(", ") : "—"}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {reassigningUserId === u.id && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground shrink-0" />
                            )}
                            <Select
                              value={matchedRole?.id != null ? String(matchedRole.id) : ""}
                              disabled={!canAssignMembers || reassigningUserId === u.id}
                              onValueChange={(newRoleId) => handleInlineRoleReassign(u, newRoleId)}
                            >
                              <SelectTrigger aria-label={`Change role for ${u.fullName}`} className="h-8 w-[170px] text-xs bg-background text-left">
                                <SelectValue placeholder="Assign role" />
                              </SelectTrigger>
                              <SelectContent>
                                {roles.map((r) => (
                                  <SelectItem key={r.id} value={String(r.id)} className="text-xs">
                                    {getRoleDisplayLabel(r.name)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAssignments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-muted-foreground">
                        No users match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Cards (< 768px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredAssignments.map((u) => {
              const primaryRoleName = resolveUserPrimaryRole(u);
              const matchedRole = roles.find(
                (r) => String(r.name).toUpperCase() === primaryRoleName.toUpperCase()
              );
              const vis = getVisibilityMeta(matchedRole?.visibilityScope || "HIERARCHY");
              return (
                <Card key={u.id} className="p-3.5 border border-border bg-card space-y-3 text-xs shadow-none">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar className="h-8 w-8 border border-border shrink-0">
                      <AvatarFallback className="text-[10px] font-bold bg-primary text-primary-foreground">
                        {getInitials(u.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-foreground truncate">{u.fullName}</p>
                      <p className="text-[11px] text-muted-foreground font-mono truncate">{u.email}</p>
                    </div>
                    {primaryRoleName && (
                      <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0", getRoleBadgeClass(primaryRoleName))}>
                        {getRoleDisplayLabel(primaryRoleName)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground gap-2">
                    <span>Scope: <strong className="text-foreground">{vis.label}</strong></span>
                    <span className="truncate">{u.teams?.length ? u.teams.map((t) => t.name).join(", ") : "No team"}</span>
                  </div>
                  <Select
                    value={matchedRole?.id != null ? String(matchedRole.id) : ""}
                    disabled={!canAssignMembers || reassigningUserId === u.id}
                    onValueChange={(newRoleId) => handleInlineRoleReassign(u, newRoleId)}
                  >
                    <SelectTrigger aria-label={`Change role for ${u.fullName}`} className="h-8 w-full text-xs bg-background">
                      <SelectValue placeholder="Assign role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)} className="text-xs">
                          {getRoleDisplayLabel(r.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Card>
              );
            })}
            {filteredAssignments.length === 0 && (
              <Card className="p-8 text-center text-xs text-muted-foreground shadow-none">
                No users match your filter.
              </Card>
            )}
          </div>
        </TabsContent>

        {/* 4. UNIFIED POLICIES & AUDIT TAB */}
        <TabsContent value="policies" className="m-0 space-y-6">
          <AccessPoliciesPanel
            roles={roles}
            canEditSettings={canEditSettings}
            onPoliciesUpdated={onDataChanged}
          />

          {canViewAudit && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                <h2 className="font-heading font-bold text-sm text-foreground">
                  Workspace RBAC, Team &amp; Security Audit Log
                </h2>
              </div>
              <RbacAuditFeed allowedTargets={["USER", "TEAM", "INVITE", "ROLE", "POLICY"]} />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Role Modals */}
      <RoleFormDialog
        open={roleFormOpen}
        onOpenChange={setRoleFormOpen}
        editRole={editRoleTarget}
        catalog={catalog}
        onSaved={onDataChanged}
      />

      <RoleCloneDialog
        sourceRole={cloneRoleTarget}
        open={Boolean(cloneRoleTarget)}
        onOpenChange={(v) => {
          if (!v) setCloneRoleTarget(null);
        }}
        onCloned={onDataChanged}
      />

      <RoleMembersDialog
        role={membersRoleTarget}
        allUsers={allUsers}
        open={Boolean(membersRoleTarget)}
        onOpenChange={(v) => {
          if (!v) setMembersRoleTarget(null);
        }}
        canEdit={canAssignMembers}
        onSaved={onDataChanged}
      />

      <DeleteRoleDialog
        role={deleteRoleTarget}
        allRoles={roles}
        open={Boolean(deleteRoleTarget)}
        onOpenChange={(v) => {
          if (!v) setDeleteRoleTarget(null);
        }}
        onDeleted={onDataChanged}
      />
    </>
  );
});
