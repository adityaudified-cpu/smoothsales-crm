"use client";

import React, { useEffect, useId, useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Search } from "lucide-react";
import { teamsApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel, TEAM_COLOR_OPTIONS } from "./team-ui-helpers";

const NONE_MANAGER = "__none__";
const DEPARTMENT_PRESETS = [
  "Inside Sales",
  "Field Sales",
  "Pre-Sales",
  "Channel Partners",
  "Enterprise Accounts",
  "Customer Success",
];

export function TeamFormDialog({ open, onOpenChange, editTeam, allUsers = [], onSaved }) {
  const idPrefix = useId();
  const isEdit = Boolean(editTeam);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState("");
  const [color, setColor] = useState("indigo");
  const [targetMonthlyLeads, setTargetMonthlyLeads] = useState("");
  const [managerId, setManagerId] = useState(NONE_MANAGER);
  const [active, setActive] = useState(true);
  const [memberIds, setMemberIds] = useState(new Set());
  const [memberSearch, setMemberSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMemberSearch("");
    if (editTeam) {
      setName(editTeam.name || "");
      setDescription(editTeam.description || "");
      setDepartment(editTeam.department || "");
      setColor(editTeam.color || "indigo");
      setTargetMonthlyLeads(editTeam.targetMonthlyLeads != null ? String(editTeam.targetMonthlyLeads) : "");
      setManagerId(editTeam.managerId || NONE_MANAGER);
      setActive(editTeam.active !== false);
      setMemberIds(new Set((editTeam.members || []).map((m) => m.id)));
    } else {
      setName("");
      setDescription("");
      setDepartment("Inside Sales");
      setColor("indigo");
      setTargetMonthlyLeads("");
      setManagerId(NONE_MANAGER);
      setActive(true);
      setMemberIds(new Set());
    }
  }, [open, editTeam]);

  const toggleMember = (id) => {
    setMemberIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Team name is required.");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        department: department.trim() || null,
        color,
        active,
        targetMonthlyLeads: targetMonthlyLeads ? Number(targetMonthlyLeads) : null,
        managerId: managerId !== NONE_MANAGER ? managerId : null,
        memberIds: Array.from(memberIds),
      };
      if (isEdit) {
        await teamsApi.update(editTeam.id, payload);
        toast.success(`Team "${name.trim()}" updated.`);
      } else {
        await teamsApi.create(payload);
        toast.success(`Team "${name.trim()}" created.`);
      }
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      toast.error(err?.message || "Failed to save team.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredUsers = allUsers.filter((u) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[580px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <DialogHeader>
            <DialogTitle className="font-heading font-extrabold text-base">
              {isEdit ? `Edit Team — ${editTeam.name}` : "Create New Team"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Organize reps into routing pods with a team manager, monthly target, and live member roster.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-tname`} className="text-xs font-semibold">
                Team Name <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Input
                id={`${idPrefix}-tname`}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jaipur Luxury Desk"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-dept`} className="text-xs font-semibold">
                Department
              </Label>
              <Input
                id={`${idPrefix}-dept`}
                list={`${idPrefix}-dept-list`}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Inside Sales"
                className="h-9 text-xs bg-background"
              />
              <datalist id={`${idPrefix}-dept-list`}>
                {DEPARTMENT_PRESETS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-mgr`} className="text-xs font-semibold">
                Team Lead / Manager
              </Label>
              <Select value={managerId} onValueChange={setManagerId}>
                <SelectTrigger id={`${idPrefix}-mgr`} className="h-9 text-xs bg-background">
                  <SelectValue placeholder="Assign a manager" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_MANAGER} className="text-xs">
                    No Manager Assigned
                  </SelectItem>
                  {allUsers
                    .filter((u) => u.active !== false)
                    .map((u) => (
                      <SelectItem key={u.id} value={u.id} className="text-xs">
                        {u.fullName} ({getRoleDisplayLabel(u.role)})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-target`} className="text-xs font-semibold">
                Monthly Lead Target
              </Label>
              <Input
                id={`${idPrefix}-target`}
                type="number"
                min={0}
                max={99999}
                value={targetMonthlyLeads}
                onChange={(e) => setTargetMonthlyLeads(e.target.value < 0 ? "0" : e.target.value)}
                placeholder="e.g. 250"
                className="h-9 text-xs bg-background tabular"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-desc`} className="text-xs font-semibold">
              Description
            </Label>
            <Input
              id={`${idPrefix}-desc`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, territory, or campaign focus"
              className="h-9 text-xs bg-background"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Badge Color</Label>
              <div className="flex items-center gap-1.5">
                {TEAM_COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-label={c.label}
                    aria-pressed={color === c.value}
                    className={`h-6 w-6 rounded-full flex items-center justify-center border transition-transform ${
                      color === c.value ? "border-foreground scale-110 ring-2 ring-ring" : "border-border"
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 rounded-full ${c.dot}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-muted/25">
              <span className="text-xs font-semibold text-foreground">Active Team</span>
              <Switch checked={active} onCheckedChange={setActive} />
            </div>
          </div>

          {/* Member Roster Checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Team Roster</Label>
              <Badge variant="outline" className="text-[10px] font-mono tabular">
                {memberIds.size} selected
              </Badge>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search workspace members..."
                className="h-8 pl-8 text-xs bg-background"
              />
            </div>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-muted/20 divide-y divide-border/60">
              {filteredUsers.map((u) => {
                const checked = memberIds.has(u.id);
                return (
                  <label
                    key={u.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/60 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Checkbox checked={checked} onCheckedChange={() => toggleMember(u.id)} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">{u.fullName}</p>
                        <p className="text-[10px] text-muted-foreground font-mono truncate">{u.email}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {getRoleDisplayLabel(u.role)}
                    </Badge>
                  </label>
                );
              })}
              {filteredUsers.length === 0 && (
                <p className="py-6 text-center text-[11px] text-muted-foreground">No matching members.</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? "Save Team" : "Create Team"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
