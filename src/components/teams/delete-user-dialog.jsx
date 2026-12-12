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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { usersApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "./team-ui-helpers";

const UNASSIGNED_SENTINEL = "__unassigned__";

export function DeleteUserDialog({ user, open, onOpenChange, allUsers = [], onDeleted }) {
  const [reassignToId, setReassignToId] = useState(UNASSIGNED_SENTINEL);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setReassignToId(UNASSIGNED_SENTINEL);
  }, [open, user]);

  if (!user) return null;

  const candidates = allUsers.filter((u) => u.id !== user.id && u.active !== false);
  const openLeads = Number(user.openLeadsCount || 0);
  const directReports = Number(user.directReportsCount || 0);

  const handleConfirmDelete = async () => {
    setSubmitting(true);
    try {
      const targetId = reassignToId !== UNASSIGNED_SENTINEL ? reassignToId : undefined;
      await usersApi.remove(user.id, targetId);
      toast.success(
        targetId
          ? `${user.fullName} removed and leads reassigned.`
          : `${user.fullName} removed.`
      );
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      toast.error(err?.message || "Failed to delete user.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-base text-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Remove {user.fullName}?
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            This immediately revokes login access for <span className="font-mono text-foreground">{user.email}</span> and removes them from active team rosters.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-xs py-1">
          {(openLeads > 0 || directReports > 0) && (
            <div className="p-3 rounded-lg border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 space-y-1">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Active Ownership Impact
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 tabular">
                {openLeads > 0 && `${openLeads} open lead(s) currently assigned. `}
                {directReports > 0 && `${directReports} direct report(s) will roll up to their next manager.`}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reassign-target-select" className="text-xs font-semibold">
              Reassign Open Leads To (Recommended)
            </Label>
            <Select value={reassignToId} onValueChange={setReassignToId}>
              <SelectTrigger id="reassign-target-select" className="h-9 text-xs bg-background">
                <SelectValue placeholder="Keep current assignment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNASSIGNED_SENTINEL} className="text-xs">
                  Do not transfer leads now
                </SelectItem>
                {candidates.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">
                    {c.fullName} ({getRoleDisplayLabel(c.role)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={submitting}
            onClick={handleConfirmDelete}
            className="gap-1.5"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Remove Member
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
