"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { authApi } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/auth-context";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const { acceptInviteSession } = useAuth();

  const [inviteInfo, setInviteInfo] = useState(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setInviteError("This invite link is missing a token.");
      setLoadingInvite(false);
      return;
    }
    authApi
      .resolveInvite(token)
      .then((data) => {
        if (!active) return;
        setInviteInfo(data);
        setInviteError("");
      })
      .catch((err) => {
        if (!active) return;
        setInviteError(err?.message || "This invite link is invalid or has expired.");
      })
      .finally(() => {
        if (active) setLoadingInvite(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const authRes = await authApi.acceptInvite(token, password);
      acceptInviteSession(authRes);
      toast.success("Workspace account activated!");
      router.push("/dashboard");
    } catch (err) {
      toast.error(err?.message || "Could not accept invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Workspace Invitation</span>
          </div>
          <h1 className="font-heading text-2xl font-extrabold text-foreground tracking-tight">
            Set up your password
          </h1>
          <p className="text-xs text-muted-foreground">
            Accept your SmoothSales CRM invite and activate your account.
          </p>
        </div>

        {loadingInvite ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Verifying your invitation...
          </div>
        ) : inviteError ? (
          <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5 space-y-3 text-xs">
            <p className="font-semibold text-destructive">{inviteError}</p>
            <p className="text-muted-foreground">
              Ask your workspace admin to resend a fresh invitation from Teams &amp; Users.
            </p>
            <Link href="/login" className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline">
              Back to Login
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {(inviteInfo?.email || inviteInfo?.name) && (
              <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{inviteInfo?.name || inviteInfo?.email}</span>
                  {inviteInfo?.role && (
                    <Badge variant="outline" className="text-[10px] font-semibold">
                      {inviteInfo.role}
                    </Badge>
                  )}
                </div>
                {inviteInfo?.email && (
                  <p className="text-[11px] text-muted-foreground font-mono">{inviteInfo.email}</p>
                )}
                {inviteInfo?.companyName && (
                  <p className="text-[11px] text-muted-foreground">
                    Workspace: <span className="font-semibold text-foreground">{inviteInfo.companyName}</span>
                    {inviteInfo?.invitedBy ? ` • Invited by ${inviteInfo.invitedBy}` : ""}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="invite-password" className="text-xs font-semibold">
                Create Password
              </Label>
              <div className="relative">
                <Input
                  id="invite-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="h-9 pr-9 text-xs bg-background"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="invite-confirm" className="text-xs font-semibold">
                Confirm Password
              </Label>
              <Input
                id="invite-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="h-9 text-xs bg-background"
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-9 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {submitting ? "Activating Account..." : "Activate & Enter Workspace"}
            </Button>
          </form>
        )}
      </div>
    </AuthSplitLayout>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-xs text-muted-foreground">Loading...</div>}>
      <AcceptInviteContent />
    </Suspense>
  );
}
