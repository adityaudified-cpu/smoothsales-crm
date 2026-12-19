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
import { Eye, EyeOff, Loader2, Mail, UserPlus } from "lucide-react";
import { usersApi } from "@/lib/api/users";
import { toast } from "sonner";
import { getRoleDisplayLabel } from "./team-ui-helpers";

const NONE_SENTINEL = "__none__";

export function UserFormDialog({
  open,
  onOpenChange,
  editUser,
  roles = [],
  teams = [],
  allUsers = [],
  onSaved,
}) {
  const idPrefix = useId();
  const isEdit = Boolean(editUser);

  const [provisionMode, setProvisionMode] = useState("invite"); // invite | direct
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [primaryRole, setPrimaryRole] = useState("AGENT");
  const [extraRoles, setExtraRoles] = useState(new Set());
  const [selectedTeams, setSelectedTeams] = useState(new Set());
  const [reportsToId, setReportsToId] = useState(NONE_SENTINEL);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    setErrorMsg("");
    setShowPassword(false);
    setPassword("");
    if (editUser) {
      setProvisionMode("direct");
      setFullName(editUser.fullName || "");
      setEmail(editUser.email || "");
      setPhone(editUser.phone || "");
      setDesignation(editUser.designation || "");
      const normPrimary = String(editUser.role || "AGENT").toUpperCase().replace("ROLE_", "");
      setPrimaryRole(normPrimary);
      const userRoles = (editUser.rolesList || [])
        .map((r) => String(r.name || "").toUpperCase().replace("ROLE_", ""))
        .filter((r) => r && r !== normPrimary);
      setExtraRoles(new Set(userRoles));
      setSelectedTeams(new Set((editUser.teams || []).map((t) => t.id)));
      setReportsToId(editUser.reportsToId || NONE_SENTINEL);
      setTwoFactorEnabled(Boolean(editUser.twoFactorEnabled));
      setActive(editUser.active !== false);
    } else {
      setProvisionMode("invite");
      setFullName("");
      setEmail("");
      setPhone("");
      setDesignation("");
      setPrimaryRole("AGENT");
      setExtraRoles(new Set());
      setSelectedTeams(new Set());
      setReportsToId(NONE_SENTINEL);
      setTwoFactorEnabled(false);
      setActive(true);
    }
  }, [open, editUser]);

  const toggleExtraRole = (roleName) => {
    setExtraRoles((prev) => {
      const next = new Set(prev);
      if (next.has(roleName)) next.delete(roleName);
      else next.add(roleName);
      return next;
    });
  };

  const toggleTeam = (teamId) => {
    setSelectedTeams((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) {
      setErrorMsg("Full name and work email are required.");
      return;
    }
    if (!isEdit && provisionMode === "direct" && password.trim().length < 8) {
      setErrorMsg("Password must be at least 8 characters for direct provisioning.");
      return;
    }
    if (isEdit && password.trim().length > 0 && password.trim().length < 8) {
      setErrorMsg("New password must be at least 8 characters.");
      return;
    }

    const roleSet = Array.from(new Set([primaryRole, ...Array.from(extraRoles)]));
    const managerId = reportsToId && reportsToId !== NONE_SENTINEL ? reportsToId : null;
    const teamIds = Array.from(selectedTeams);

    setSubmitting(true);
    try {
      const parts = trimmedName.split(/\s+/);
      const firstName = parts[0];
      const lastName = parts.slice(1).join(" ");

      if (isEdit) {
        await usersApi.update(editUser.id, {
          firstName,
          lastName,
          email: trimmedEmail,
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          password: password.trim() || null,
          role: primaryRole,
          roles: roleSet,
          teamIds,
          reportsToId: managerId,
          twoFactorEnabled,
          active,
        });
        toast.success(`${trimmedName} updated.`);
      } else if (provisionMode === "invite") {
        await usersApi.invite({
          name: trimmedName,
          email: trimmedEmail,
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          role: primaryRole,
          roles: roleSet,
          teamIds,
          reportsToId: managerId,
          twoFactorEnabled,
        });
        toast.success(`Invitation sent to ${trimmedEmail}.`);
      } else {
        await usersApi.create({
          firstName,
          lastName,
          email: trimmedEmail,
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          password: password.trim(),
          role: primaryRole,
          roles: roleSet,
          teamIds,
          reportsToId: managerId,
          twoFactorEnabled,
        });
        toast.success(`User account created for ${trimmedName}.`);
      }

      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      const msg = err?.message || "Failed to save user.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const roleChoices = roles.length
    ? roles
    : [
        { name: "AGENT" },
        { name: "TEAM_LEADER" },
        { name: "BRANCH_HEAD" },
        { name: "ADMIN" },
      ];

  const managerCandidates = allUsers.filter((u) => u.id !== editUser?.id && u.active !== false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <DialogHeader>
            <DialogTitle className="font-heading font-extrabold text-base">
              {isEdit ? `Edit ${editUser.fullName}` : "Add Team Member"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {isEdit
                ? "Update identity, roles, team assignments, reporting manager, and security controls."
                : "Send an email invite link or directly provision an active login with a password."}
            </DialogDescription>
          </DialogHeader>

          {!isEdit && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-muted border border-border">
              <button
                type="button"
                onClick={() => setProvisionMode("invite")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors ${
                  provisionMode === "invite"
                    ? "bg-card text-foreground shadow-xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Send Email Invite
              </button>
              <button
                type="button"
                onClick={() => setProvisionMode("direct")}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors ${
                  provisionMode === "direct"
                    ? "bg-card text-foreground shadow-xs border border-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Create with Password
              </button>
            </div>
          )}

          {errorMsg && (
            <div role="alert" className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/5 text-destructive font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-name`} className="text-xs font-semibold">
                Full Name <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Input
                id={`${idPrefix}-name`}
                name="fullName"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-email`} className="text-xs font-semibold">
                Work Email <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Input
                id={`${idPrefix}-email`}
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rahul@company.com"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-phone`} className="text-xs font-semibold">
                Phone
              </Label>
              <Input
                id={`${idPrefix}-phone`}
                name="phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-9 text-xs bg-background font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-designation`} className="text-xs font-semibold">
                Job Title / Designation
              </Label>
              <Input
                id={`${idPrefix}-designation`}
                name="designation"
                autoComplete="organization-title"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Senior Sales Executive"
                className="h-9 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-role`} className="text-xs font-semibold">
                Primary Role <span aria-hidden="true" className="text-destructive">*</span>
              </Label>
              <Select
                value={primaryRole}
                onValueChange={(val) => {
                  setPrimaryRole(val);
                  setExtraRoles((prev) => {
                    const next = new Set(prev);
                    next.delete(val);
                    return next;
                  });
                }}
              >
                <SelectTrigger id={`${idPrefix}-role`} className="h-9 text-xs bg-background">
                  <SelectValue placeholder="Select Primary Role" />
                </SelectTrigger>
                <SelectContent>
                  {roleChoices.map((r) => {
                    const norm = String(r.name || "").toUpperCase();
                    return (
                      <SelectItem key={norm} value={norm} className="text-xs">
                        {getRoleDisplayLabel(norm)}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-manager`} className="text-xs font-semibold">
                Reports To (Manager)
              </Label>
              <Select value={reportsToId} onValueChange={setReportsToId}>
                <SelectTrigger id={`${idPrefix}-manager`} className="h-9 text-xs bg-background">
                  <SelectValue placeholder="None (Top-Level)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_SENTINEL} className="text-xs">
                    None (Top-Level / Direct)
                  </SelectItem>
                  {managerCandidates.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)} className="text-xs">
                      {u.fullName} ({getRoleDisplayLabel(u.role)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {(provisionMode === "direct" || isEdit) && (
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-password`} className="text-xs font-semibold">
                {isEdit ? "Change Password (Optional)" : "Initial Password"}{" "}
                {!isEdit && <span aria-hidden="true" className="text-destructive">*</span>}
              </Label>
              <div className="relative">
                <Input
                  id={`${idPrefix}-password`}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required={!isEdit && provisionMode === "direct"}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isEdit ? "Leave blank to keep current password" : "Minimum 8 characters"}
                  className="h-9 pr-9 text-xs bg-background"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Secondary / Additive Roles */}
          {roleChoices.length > 1 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Additional Roles (Optional)</Label>
              <div className="flex flex-wrap gap-1.5">
                {roleChoices
                  .map((r) => String(r.name || "").toUpperCase())
                  .filter((r) => r !== primaryRole)
                  .map((r) => {
                    const checked = extraRoles.has(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleExtraRole(r)}
                        aria-pressed={checked}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                          checked
                            ? "bg-primary/10 text-primary border-primary/40 font-semibold"
                            : "bg-background text-muted-foreground border-border hover:text-foreground"
                        }`}
                      >
                        {getRoleDisplayLabel(r)}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Team Assignments */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">Assign to Teams</Label>
              <Badge variant="outline" className="text-[10px] font-mono tabular">
                {selectedTeams.size} selected
              </Badge>
            </div>
            {teams.length === 0 ? (
              <p className="text-[11px] text-muted-foreground py-2 px-3 rounded-lg border border-dashed border-border">
                No teams created yet. Create teams in the Teams tab to group reps.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-2 rounded-lg border border-border bg-muted/20">
                {teams.map((t) => {
                  const checked = selectedTeams.has(t.id);
                  return (
                    <label
                      key={t.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted/60 cursor-pointer select-none"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggleTeam(t.id)}
                      />
                      <span className="text-xs font-medium text-foreground truncate">{t.name}</span>
                      {t.department && (
                        <span className="ml-auto text-[10px] text-muted-foreground truncate">
                          {t.department}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Security & Status Switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/25">
              <div>
                <p className="text-xs font-semibold text-foreground">Require 2FA</p>
                <p className="text-[10px] text-muted-foreground">Enforce email OTP on login</p>
              </div>
              <Switch checked={twoFactorEnabled} onCheckedChange={setTwoFactorEnabled} />
            </div>

            {isEdit && (
              <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/25">
                <div>
                  <p className="text-xs font-semibold text-foreground">Account Active</p>
                  <p className="text-[10px] text-muted-foreground">Allow user to sign in</p>
                </div>
                <Switch checked={active} onCheckedChange={setActive} />
              </div>
            )}
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit
                ? "Save Changes"
                : provisionMode === "invite"
                ? "Send Invitation"
                : "Create User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
