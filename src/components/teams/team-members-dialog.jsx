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
import { Loader2, Search, UsersRound } from "lucide-react";
import { teamsApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "./team-ui-helpers";

export function TeamMembersDialog({ team, open, onOpenChange, allUsers = [], onSaved }) {
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && team) {
      setSelected(new Set((team.members || []).map((m) => m.id)));
      setSearch("");
    }
  }, [open, team]);

  if (!team) return null;

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await teamsApi.updateMembers(team.id, {
        memberIds: Array.from(selected),
        managerId: team.managerId || undefined,
      });
      toast.success(`Updated roster for ${team.name}.`);
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.message || "Failed to update team roster.");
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
      u.designation?.toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
            <UsersRound className="h-4 w-4 text-primary" />
            Manage Members — {team.name}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Select team members assigned to this pod for lead distribution and call campaigns.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search members..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            <Badge variant="outline" className="text-[11px] font-mono tabular">
              {selected.size} members
            </Badge>
          </div>

          <div className="max-h-72 overflow-y-auto rounded-lg border border-border divide-y divide-border/60">
            {filtered.map((u) => (
              <label
                key={u.id}
                className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/50 cursor-pointer select-none"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Checkbox checked={selected.has(u.id)} onCheckedChange={() => toggle(u.id)} />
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
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={handleSave} className="gap-1.5">
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Roster
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
