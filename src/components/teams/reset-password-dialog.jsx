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
import { Eye, EyeOff, KeyRound, Loader2, Mail } from "lucide-react";
import { usersApi } from "@/lib/api/users";
import { toast } from "sonner";

export function ResetPasswordDialog({ user, open, onOpenChange }) {
  const [mode, setMode] = useState("email"); // email | temp
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMode("email");
      setNewPassword("");
      setShowPassword(false);
    }
  }, [open, user]);

  if (!user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === "temp" && newPassword.trim().length < 8) {
      toast.error("Temporary password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await usersApi.resetPassword(user.id, mode === "temp" ? { newPassword: newPassword.trim() } : {});
      toast.success(
        mode === "temp"
          ? `Temporary password updated for ${user.fullName}.`
          : `Password reset email sent to ${user.email}.`
      );
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.message || "Failed to process password reset.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <DialogHeader>
            <DialogTitle className="font-heading font-extrabold text-base flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              Reset Password — {user.fullName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Send a 1-hour reset link to <span className="font-mono text-foreground">{user.email}</span> or set a temporary password now.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-muted border border-border">
            <button
              type="button"
              onClick={() => setMode("email")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                mode === "email"
                  ? "bg-card text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Send Reset Email
            </button>
            <button
              type="button"
              onClick={() => setMode("temp")}
              className={`flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors ${
                mode === "temp"
                  ? "bg-card text-foreground shadow-xs border border-border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              Set Temp Password
            </button>
          </div>

          {mode === "temp" ? (
            <div className="space-y-1.5">
              <Label htmlFor="admin-temp-password" className="text-xs font-semibold">
                Temporary Password
              </Label>
              <div className="relative">
                <Input
                  id="admin-temp-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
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
          ) : (
            <p className="p-3 rounded-lg bg-muted/40 border border-border text-[11px] text-muted-foreground">
              The user will receive an email with a secure 1-hour link to choose their own password.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting} className="gap-1.5">
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {mode === "temp" ? "Save Password" : "Send Reset Link"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
