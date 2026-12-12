"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { teamsApi } from "@/lib/api/users";
import { toast } from "sonner";

export function DeleteTeamDialog({ team, open, onOpenChange, onDeleted }) {
  const [submitting, setSubmitting] = useState(false);

  if (!team) return null;

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await teamsApi.remove(team.id);
      toast.success(`Team "${team.name}" dissolved.`);
      onOpenChange(false);
      onDeleted?.();
    } catch (err) {
      toast.error(err?.message || "Failed to delete team.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Delete Team &ldquo;{team.name}&rdquo;?
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            This dissolves the team and safely detaches its {team.memberCount || 0} member(s) and {team.openLeadsCount || 0} lead reference(s). Individual user accounts are not deleted.
          </DialogDescription>
        </DialogHeader>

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
            Delete Team
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
