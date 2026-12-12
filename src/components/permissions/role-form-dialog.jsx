"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Save, Search } from "lucide-react";
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { TEAM_COLOR_OPTIONS } from "@/components/teams/team-ui-helpers";
import {
  formatPermLabel,
  groupCatalogByModule,
  REASSIGNMENT_SCOPES,
  RISK_BADGES,
  ROLE_PRESETS,
  VISIBILITY_SCOPES,
} from "./perm-ui-helpers";

export function RoleFormDialog({
  open,
  onOpenChange,
  editRole,
  catalog = [],
  onSaved,
}) {
  const idPrefix = useId();
  const isEdit = Boolean(editRole);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [require2fa, setRequire2fa] = useState(false);
  const [visibilityScope, setVisibilityScope] = useState("HIERARCHY");
  const [reassignmentScope, setReassignmentScope] = useState("OWN_TEAM");
  const [color, setColor] = useState("indigo");
  const [selectedPerms, setSelectedPerms] = useState(new Set());
  const [permSearch, setPermSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPermSearch("");
    if (editRole) {
      setName(editRole.name || "");
      setDescription(editRole.description || "");
      setRequire2fa(Boolean(editRole.require2fa));
      setVisibilityScope(editRole.visibilityScope || "HIERARCHY");
      setReassignmentScope(editRole.reassignmentScope || "OWN_TEAM");
      setColor(editRole.color || "indigo");
      setSelectedPerms(new Set(editRole.permissions || []));
    } else {
      setName("");
      setDescription("");
      setRequire2fa(false);
      setVisibilityScope("HIERARCHY");
      setReassignmentScope("OWN_TEAM");
      setColor("indigo");
      setSelectedPerms(new Set(["DASHBOARD_VIEW"]));
    }
  }, [open, editRole]);

  const groupedCatalog = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const groups = groupCatalogByModule(catalog);
    if (!q) return groups;
    return groups
      .map((g) => ({
        group: g.group,
        items: g.items.filter(
          (i) =>
            i.key.toLowerCase().includes(q) ||
            i.label.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            g.group.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [catalog, permSearch]);

  const allKeys = useMemo(() => catalog.map((c) => c.key), [catalog]);

  const togglePerm = (key) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleGroup = (items) => {
    const keys = items.map((i) => i.key);
    const allChecked = keys.every((k) => selectedPerms.has(k));
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (allChecked) keys.forEach((k) => next.delete(k));
      else keys.forEach((k) => next.add(k));
      return next;
    });
  };

  const applyPreset = (preset) => {
    const valid = new Set(allKeys);
    setSelectedPerms(new Set(preset.keys.filter((k) => valid.size === 0 || valid.has(k))));
    setVisibilityScope(preset.visibilityScope);
    setReassignmentScope(preset.reassignmentScope);
    toast.info(`Applied "${preset.label}" permission template.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Role name is required.");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim(),
        require2fa,
        visibilityScope,
        reassignmentScope,
        color,
        permissions: Array.from(selectedPerms),
      };
      if (isEdit) {
        await rolesApi.update(editRole.id, body);
        toast.success(`Role "${name.trim()}" updated.`);
      } else {
        await rolesApi.create(body);
        toast.success(`Role "${name.trim()}" created.`);
      }
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.message || "Failed to save role.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[740px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <DialogHeader>
            <DialogTitle className="font-heading font-extrabold text-base">
              {isEdit ? `Edit Role — ${editRole.name}` : "Create Custom Role"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure role identity, data visibility scope, lead reassignment rules, and granular permissions.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-rname`} className="text-xs font-semibold">
                Role Name <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Input
                id={`${idPrefix}-rname`}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Field Sales Executive"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-rdesc`} className="text-xs font-semibold">
                Description
              </Label>
              <Input
                id={`${idPrefix}-rdesc`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Responsibilities and operational focus"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-vscope`} className="text-xs font-semibold">
                Data Visibility Scope
              </Label>
              <Select value={visibilityScope} onValueChange={setVisibilityScope}>
                <SelectTrigger id={`${idPrefix}-vscope`} className="h-9 text-xs bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VISIBILITY_SCOPES.map((s) => (
                    <SelectItem key={s.value} value={s.value} className="text-xs">
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-rscope`} className="text-xs font-semibold">
                Lead Reassignment Scope
              </Label>
              <Select value={reassignmentScope} onValueChange={setReassignmentScope}>
                <SelectTrigger id={`${idPrefix}-rscope`} className="h-9 text-xs bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REASSIGNMENT_SCOPES.map((s) => (
                    <SelectItem key={s.value} value={s.value} className="text-xs">
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Role Badge Accent</Label>
              <div className="flex items-center gap-1.5">
                {TEAM_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-label={c.label}
                    aria-pressed={color === c.value}
                    className={`h-6 w-6 rounded-full flex items-center justify-center border ${
                      color === c.value ? "border-foreground scale-110 ring-2 ring-ring" : "border-border"
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 rounded-full ${c.dot}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-muted/25">
              <div>
                <p className="text-xs font-semibold text-foreground">Require 2FA</p>
                <p className="text-[10px] text-muted-foreground">Mandatory email OTP on login</p>
              </div>
              <Switch checked={require2fa} onCheckedChange={setRequire2fa} />
            </div>
          </div>

          {/* Quick Starter Templates */}
          {!isEdit && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">Starter Templates:</span>
              {ROLE_PRESETS.map((p) => (
                <Button
                  key={p.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => applyPreset(p)}
                  className="h-7 text-[11px]"
                >
                  {p.label}
                </Button>
              ))}
            </div>
          )}

          {/* Granular Permission Selector */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-semibold">
                Granular Permissions ({selectedPerms.size} / {allKeys.length} selected)
              </Label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedPerms.size === allKeys.length) setSelectedPerms(new Set());
                    else setSelectedPerms(new Set(allKeys));
                  }}
                  className="text-[11px] text-primary font-semibold hover:underline"
                >
                  {selectedPerms.size === allKeys.length ? "Clear All" : "Select All"}
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                type="search"
                aria-label="Filter permissions"
                value={permSearch}
                onChange={(e) => setPermSearch(e.target.value)}
                placeholder="Search permissions by module, name, or key..."
                className="h-8 pl-8 text-xs bg-background"
              />
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {groupedCatalog.map(({ group, items }) => {
                const selectedInGroup = items.filter((i) => selectedPerms.has(i.key)).length;
                const allInGroup = selectedInGroup === items.length;
                return (
                  <div key={group} className="rounded-lg border border-border bg-muted/20 overflow-hidden">
                    <div className="px-3 py-2 bg-muted/40 border-b border-border flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={allInGroup}
                          onCheckedChange={() => toggleGroup(items)}
                          aria-label={`Select all permissions in ${group}`}
                        />
                        <button
                          type="button"
                          onClick={() => toggleGroup(items)}
                          className="font-bold text-xs text-foreground hover:text-primary text-left"
                        >
                          {group}
                        </button>
                      </div>
                      <Badge variant="outline" className="text-[10px] font-mono tabular">
                        {selectedInGroup}/{items.length}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2">
                      {items.map((perm) => {
                        const checked = selectedPerms.has(perm.key);
                        return (
                          <label
                            key={perm.key}
                            className={`flex items-start gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
                              checked
                                ? "bg-primary/5 border-primary/35"
                                : "bg-card border-border/70 hover:border-primary/25"
                            }`}
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() => togglePerm(perm.key)}
                              className="mt-0.5"
                            />
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-semibold text-foreground truncate">
                                  {perm.label || formatPermLabel(perm.key)}
                                </span>
                                <span className={`px-1 py-0 rounded border text-[9px] font-semibold shrink-0 ${RISK_BADGES[perm.riskLevel] || RISK_BADGES.LOW}`}>
                                  {perm.riskLevel || "LOW"}
                                </span>
                              </div>
                              <p className="text-[10px] text-muted-foreground line-clamp-1">{perm.description}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {isEdit ? "Save Role Changes" : "Create Role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
