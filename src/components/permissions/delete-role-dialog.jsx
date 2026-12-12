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
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "@/components/teams/team-ui-helpers";

export function DeleteRoleDialog({ role, allRoles = [], open, onOpenChange, onDeleted }) {
  const [fallbackRoleId, setFallbackRoleId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fallbackCandidates = allRoles.filter((r) => r.id !== role?.id);

  useEffect(() => {
    if (open && role) {
      const agent = fallbackCandidates.find((r) => String(r.name).toUpperCase() === "AGENT");
      setFallbackRoleId(agent?.id || fallbackCandidates[0]?.id || "");
    }
  }, [open, role]);

  if (!role) return null;

  const hasMembers = Number(role.memberCount || 0) > 0;

  const handleDelete = async () => {
    if (hasMembers && !fallbackRoleId) {
      toast.error("Please select a fallback role to reassign existing members.");
      return;
    }
    setSubmitting(true);
    try {
      await rolesApi.remove(role.id, hasMembers ? fallbackRoleId : undefined);
      toast.success(`Role "${role.name}" deleted.`);
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      toast.error(err?.message || "Failed to delete role.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Delete Role &ldquo;{role.name}&rdquo;?
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            This permanently removes the custom role. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {hasMembers && (
          <div className="space-y-3 text-xs py-1">
            <div className="p-3 rounded-lg border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800">
              <p className="font-semibold text-amber-900 dark:text-amber-200 tabular">
                {role.memberCount} active user(s) currently hold this role.
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                Choose a replacement role so those members keep seamless access.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fallback-role-select" className="text-xs font-semibold">
                Fallback Role <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Select value={fallbackRoleId} onValueChange={setFallbackRoleId}>
                <SelectTrigger id="fallback-role-select" className="h-9 text-xs bg-background">
                  <SelectValue placeholder="Select replacement role" />
                </SelectTrigger>
                <SelectContent>
                  {fallbackCandidates.map((r) => (
                    <SelectItem key={r.id} value={r.id} className="text-xs">
                      {getRoleDisplayLabel(r.name)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={submitting}
            onClick={handleDelete}
            className="gap-1.5"
          >
            {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            Delete Role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
