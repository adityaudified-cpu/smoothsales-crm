"use client";

import React, { useEffect, useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Users } from "lucide-react";
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "@/components/teams/team-ui-helpers";

export function RoleMembersDialog({ role, allUsers = [], open, onOpenChange, canEdit, onSaved }) {
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [initialIds, setInitialIds] = useState(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !role?.id) return;
    let active = true;
    setLoading(true);
    setSearch("");
    rolesApi
      .members(role.id)
      .then((members) => {
        if (!active) return;
        const ids = new Set((members || []).map((m) => m.id));
        setSelectedIds(ids);
        setInitialIds(ids);
      })
      .catch(() => {
        if (!active) return;
        setSelectedIds(new Set());
        setInitialIds(new Set());
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, role?.id]);

  if (!role) return null;

  const toggle = (id) => {
    if (!canEdit) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    const added = Array.from(selectedIds).filter((id) => !initialIds.has(id));
    const removed = Array.from(initialIds).filter((id) => !selectedIds.has(id));
    if (added.length === 0 && removed.length === 0) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    try {
      if (added.length > 0) {
        await rolesApi.assignMembers(role.id, { userIds: added, mode: "SET_PRIMARY" });
      }
      if (removed.length > 0) {
        await rolesApi.assignMembers(role.id, { userIds: removed, mode: "REMOVE" });
      }
      toast.success(`Updated role assignments for ${role.name}.`);
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.message || "Failed to update role members.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = allUsers.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Members with &ldquo;{getRoleDisplayLabel(role.name)}&rdquo;
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Assigning a user sets this role as their active workspace permission profile.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search workspace users..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Badge variant="outline" className="text-[11px] font-mono tabular">
              {selectedIds.size} assigned
            </Badge>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading members...
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto rounded-lg border border-border divide-y divide-border/60">
              {filtered.map((u) => (
                <label
                  key={u.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/50 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Checkbox
                      checked={selectedIds.has(u.id)}
                      disabled={!canEdit}
                      onCheckedChange={() => toggle(u.id)}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{u.fullName}</p>
                      <p className="text-[11px] text-muted-foreground font-mono truncate">{u.email}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {getRoleDisplayLabel(u.role)}
                  </Badge>
                </label>
              ))}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canEdit && (
            <Button type="button" size="sm" disabled={saving || loading} onClick={handleSave} className="gap-1.5">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Assignments
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
