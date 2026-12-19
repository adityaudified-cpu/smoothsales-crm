"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Loader2, Lock, RotateCcw, Save, Search } from "lucide-react";
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "@/components/teams/team-ui-helpers";
import {
  formatPermLabel,
  groupCatalogByModule,
  isSystemRole,
  RISK_BADGES,
} from "./perm-ui-helpers";

const ALL_MODULES = "__all__";

export function PermissionMatrix({
  roles = [],
  catalog = [],
  canEdit,
  canCreate,
  onCloneRole,
  onSaved,
}) {
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState(ALL_MODULES);
  const [diffOnly, setDiffOnly] = useState(false);
  const [draftOverrides, setDraftOverrides] = useState({}); // { roleId: Set<string> }
  const [saving, setSaving] = useState(false);

  const grouped = useMemo(() => groupCatalogByModule(catalog), [catalog]);
  const moduleNames = useMemo(() => grouped.map((g) => g.group), [grouped]);

  const effectivePermSet = (role) => {
    if (draftOverrides[role.id]) return draftOverrides[role.id];
    return new Set(role.permissions || []);
  };

  const dirtyRoleIds = useMemo(() => {
    return Object.keys(draftOverrides).filter((roleId) => {
      const role = roles.find((r) => String(r.id) === String(roleId));
      if (!role) return false;
      const orig = new Set(role.permissions || []);
      const next = draftOverrides[roleId];
      if (orig.size !== next.size) return true;
      for (const k of next) if (!orig.has(k)) return true;
      return false;
    });
  }, [draftOverrides, roles]);

  const toggleCell = (role, permKey) => {
    if (!canEdit || isSystemRole(role)) return;
    setDraftOverrides((prev) => {
      const current = new Set(prev[role.id] || role.permissions || []);
      if (current.has(permKey)) current.delete(permKey);
      else current.add(permKey);
      return { ...prev, [role.id]: current };
    });
  };

  const handleSaveMatrix = async () => {
    if (dirtyRoleIds.length === 0) return;
    setSaving(true);
    try {
      for (const roleId of dirtyRoleIds) {
        const role = roles.find((r) => String(r.id) === String(roleId));
        if (!role) continue;
        await rolesApi.update(role.id, {
          name: role.name,
          description: role.description || "",
          require2fa: Boolean(role.require2fa),
          visibilityScope: role.visibilityScope || "HIERARCHY",
          reassignmentScope: role.reassignmentScope || "OWN_TEAM",
          color: role.color || null,
          permissions: Array.from(draftOverrides[roleId]),
        });
      }
      toast.success(`Saved permission matrix updates across ${dirtyRoleIds.length} role(s).`);
      setDraftOverrides({});
      onSaved?.();
    } catch (err) {
      toast.error(err?.message || "Failed to save matrix changes.");
    } finally {
      setSaving(false);
    }
  };

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grouped
      .filter((g) => moduleFilter === ALL_MODULES || g.group === moduleFilter)
      .map((g) => ({
        group: g.group,
        items: g.items.filter((item) => {
          if (q) {
            const match =
              item.key.toLowerCase().includes(q) ||
              item.label.toLowerCase().includes(q) ||
              item.description.toLowerCase().includes(q);
            if (!match) return false;
          }
          if (diffOnly && roles.length > 1) {
            const states = roles.map((r) => effectivePermSet(r).has(item.key));
            const allSame = states.every((s) => s === states[0]);
            if (allSame) return false;
          }
          return true;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [grouped, moduleFilter, search, diffOnly, roles, draftOverrides]);

  return (
    <div className="space-y-4">
      <Card className="p-3.5 bg-card border border-border rounded-xl">
        <div role="search" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                type="search"
                aria-label="Filter matrix permissions"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search permissions or modules..."
                className="h-9 pl-8 text-xs bg-background"
              />
            </div>

            <Select value={moduleFilter} onValueChange={setModuleFilter}>
              <SelectTrigger aria-label="Filter matrix by module" className="h-9 w-[190px] text-xs bg-background">
                <SelectValue placeholder="All Modules" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_MODULES} className="text-xs">All Modules ({moduleNames.length})</SelectItem>
                {moduleNames.map((m) => (
                  <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
            <Switch checked={diffOnly} onCheckedChange={setDiffOnly} />
            <span>Differences only</span>
          </label>
        </div>
      </Card>

      {dirtyRoleIds.length > 0 && (
        <Card className="p-3 bg-primary/5 border border-primary/30 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Badge className="tabular">{dirtyRoleIds.length} role(s) modified</Badge>
            <span className="text-muted-foreground">Click Save Matrix to apply these permission changes.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5 bg-card"
              onClick={() => setDraftOverrides({})}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSaveMatrix}
              className="h-8 text-xs gap-1.5"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Matrix
            </Button>
          </div>
        </Card>
      )}

      <Card className="border border-border bg-card rounded-xl overflow-hidden shadow-none">
        <div tabIndex={0} role="region" aria-label="Role permission comparison matrix" className="overflow-x-auto max-h-[68vh]">
          <table className="w-full text-xs border-collapse min-w-[780px]">
            <caption className="sr-only">Permissions matrix comparing system and custom roles</caption>
            <thead className="sticky top-0 z-20 bg-muted/95 backdrop-blur border-b border-border">
              <tr>
                <th scope="col" className="sticky left-0 z-30 bg-muted/95 py-3 px-4 text-left font-bold text-foreground min-w-[260px] border-r border-border">
                  Permission &amp; Risk
                </th>
                {roles.map((r) => {
                  const locked = isSystemRole(r);
                  const isDirty = dirtyRoleIds.includes(r.id);
                  return (
                    <th key={r.id} scope="col" className="py-2.5 px-3 text-center min-w-[135px] border-r border-border/60 last:border-r-0">
                      <div className="space-y-1">
                        <div className="flex items-center justify-center gap-1 font-bold text-foreground">
                          <span className="truncate max-w-[100px]" title={r.name}>
                            {getRoleDisplayLabel(r.name)}
                          </span>
                          {locked && <Lock className="h-3 w-3 text-muted-foreground shrink-0" aria-label="Built-in role" />}
                        </div>
                        <div className="flex items-center justify-center gap-1 text-[10px]">
                          <Badge variant={isDirty ? "default" : "outline"} className="text-[9px] px-1.5 py-0 tabular">
                            {effectivePermSet(r).size} perms
                          </Badge>
                          {locked && canCreate && (
                            <button
                              type="button"
                              onClick={() => onCloneRole?.(r)}
                              title={`Clone ${r.name} to customize`}
                              className="text-primary hover:underline inline-flex items-center gap-0.5 font-semibold"
                            >
                              <Copy className="h-2.5 w-2.5" />
                              Clone
                            </button>
                          )}
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredGroups.map(({ group, items }) => (
                <React.Fragment key={group}>
                  <tr className="bg-muted/40">
                    <th
                      colSpan={roles.length + 1}
                      scope="colgroup"
                      className="py-2 px-4 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground"
                    >
                      {group}
                    </th>
                  </tr>
                  {items.map((perm) => (
                    <tr key={perm.key} className="hover:bg-muted/20 transition-colors">
                      <th scope="row" className="sticky left-0 z-10 bg-card py-2.5 px-4 text-left font-normal border-r border-border">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{perm.label || formatPermLabel(perm.key)}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">{perm.key}</p>
                          </div>
                          <span className={`px-1.5 py-0 rounded border text-[9px] font-semibold shrink-0 ${RISK_BADGES[perm.riskLevel] || RISK_BADGES.LOW}`}>
                            {perm.riskLevel || "LOW"}
                          </span>
                        </div>
                      </th>
                      {roles.map((role) => {
                        const locked = isSystemRole(role);
                        const checked = effectivePermSet(role).has(perm.key);
                        const interactive = canEdit && !locked;
                        return (
                          <td
                            key={`${role.id}-${perm.key}`}
                            className="py-2.5 px-3 text-center border-r border-border/50 last:border-r-0"
                          >
                            <div className="inline-flex items-center justify-center">
                              <Checkbox
                                aria-label={`${perm.label} for ${role.name}`}
                                checked={checked}
                                disabled={!interactive}
                                onCheckedChange={() => toggleCell(role, perm.key)}
                                className={!interactive ? "opacity-75" : "cursor-pointer"}
                              />
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
              {filteredGroups.length === 0 && (
                <tr>
                  <td colSpan={roles.length + 1} className="py-12 text-center text-muted-foreground">
                    No permissions match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
