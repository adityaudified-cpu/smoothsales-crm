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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Loader2 } from "lucide-react";
import { rolesApi } from "@/lib/api/users";
import { toast } from "sonner";
import { REASSIGNMENT_SCOPES, VISIBILITY_SCOPES } from "./perm-ui-helpers";

export function RoleCloneDialog({ sourceRole, open, onOpenChange, onCloned }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibilityScope, setVisibilityScope] = useState("HIERARCHY");
  const [reassignmentScope, setReassignmentScope] = useState("OWN_TEAM");
  const [require2fa, setRequire2fa] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && sourceRole) {
      setName(`${sourceRole.name}_CUSTOM`);
      setDescription(`Customized from ${sourceRole.name}`);
      setVisibilityScope(sourceRole.visibilityScope || "HIERARCHY");
      setReassignmentScope(sourceRole.reassignmentScope || "OWN_TEAM");
      setRequire2fa(Boolean(sourceRole.require2fa));
    }
  }, [open, sourceRole]);

  if (!sourceRole) return null;

  const handleClone = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a name for the cloned role.");
      return;
    }
    setSaving(true);
    try {
      await rolesApi.clone(sourceRole.id, {
        name: name.trim(),
        description: description.trim(),
        visibilityScope,
        reassignmentScope,
        require2fa,
      });
      toast.success(`Cloned "${sourceRole.name}" into custom role "${name.trim().toUpperCase()}".`);
      onOpenChange(false);
      onCloned?.();
    } catch (err) {
      toast.error(err?.message || "Failed to clone role.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <form onSubmit={handleClone} className="space-y-4 text-xs">
          <DialogHeader>
            <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
              <Copy className="h-4 w-4 text-primary" />
              Clone &ldquo;{sourceRole.name}&rdquo;
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Copies all {sourceRole.permissions?.length || 0} permission(s) into a fully editable custom role for your workspace.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="clone-role-name" className="text-xs font-semibold">
                New Custom Role Name <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Input
                id="clone-role-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. SENIOR_FIELD_AGENT"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="clone-role-desc" className="text-xs font-semibold">
                Description
              </Label>
              <Input
                id="clone-role-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="clone-vscope" className="text-xs font-semibold">Visibility Scope</Label>
                <Select value={visibilityScope} onValueChange={setVisibilityScope}>
                  <SelectTrigger id="clone-vscope" className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBILITY_SCOPES.map((s) => (
                      <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="clone-rscope" className="text-xs font-semibold">Reassignment Scope</Label>
                <Select value={reassignmentScope} onValueChange={setReassignmentScope}>
                  <SelectTrigger id="clone-rscope" className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REASSIGNMENT_SCOPES.map((s) => (
                      <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30">
              <div>
                <p className="font-semibold text-foreground">Require 2FA</p>
                <p className="text-[10px] text-muted-foreground">Enforce OTP verification for holders of this role</p>
              </div>
              <Switch checked={require2fa} onCheckedChange={setRequire2fa} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
              Clone Role
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
