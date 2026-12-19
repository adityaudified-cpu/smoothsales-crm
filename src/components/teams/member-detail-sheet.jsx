"use client";

import React, { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  AlertTriangle,
  Briefcase,
  Clock,
  KeyRound,
  Loader2,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { usersApi } from "@/lib/api/users";
import { toast } from "sonner";
import {
  formatRelativeTime,
  getInitials,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  getTeamColorOption,
  PRESENCE_META,
} from "./team-ui-helpers";
import { cn } from "@/lib/utils";

export function MemberDetailSheet({
  user,
  open,
  onOpenChange,
  canEdit,
  onEdit,
  onResetPassword,
  onResendInvite,
}) {
  const [activity, setActivity] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityError, setActivityError] = useState(false);

  const fetchActivity = (userId) => {
    let active = true;
    setLoadingActivity(true);
    setActivityError(false);
    usersApi
      .activity(userId, { page: 0, size: 15 })
      .then((res) => {
        if (active) setActivity(res.items || []);
      })
      .catch(() => {
        if (active) { setActivity([]); setActivityError(true); }
      })
      .finally(() => {
        if (active) setLoadingActivity(false);
      });
    return () => { active = false; };
  };

  useEffect(() => {
    if (!open || !user?.id) return;
    return fetchActivity(user.id);
  }, [open, user?.id]);

  if (!user) return null;

  const presence = PRESENCE_META[user.status] || PRESENCE_META.OFFLINE;
  const roles = user.rolesList?.length ? user.rolesList : [{ id: "primary", name: user.role }];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-[460px] overflow-y-auto p-6 space-y-5">
        <SheetHeader className="text-left space-y-3">
          <div className="flex items-start gap-3 pr-6">
            <Avatar className="h-12 w-12 border border-border shrink-0">
              <AvatarFallback className="text-sm font-bold bg-primary text-primary-foreground">
                {getInitials(user.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <SheetTitle className="font-heading text-lg font-extrabold text-foreground truncate">
                {user.fullName}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground truncate">
                {user.designation || "Team Member"}
              </SheetDescription>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold",
                    presence.badgeClass
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", presence.dotClass)} />
                  {presence.label}
                </span>
                <Badge variant={user.active ? "outline" : "destructive"} className="text-[10px]">
                  {user.active ? "Account Active" : "Deactivated"}
                </Badge>
                {user.pendingInvite && (
                  <Badge variant="outline" className="text-[10px] border-amber-300 bg-amber-50 text-amber-700">
                    Pending Invite
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => onEdit?.(user)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5" onClick={() => onResetPassword?.(user)}>
              <KeyRound className="h-3.5 w-3.5" />
              Reset Password
            </Button>
            {user.pendingInvite && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5 text-primary border-primary/30"
                onClick={async () => {
                  await onResendInvite?.(user);
                }}
              >
                <Send className="h-3.5 w-3.5" />
                Resend Invite
              </Button>
            )}
          </div>
        )}

        <Separator />

        {/* Contact & Hierarchy Metrics */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-border bg-muted/25 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Open Leads Assigned</p>
            <p className="text-lg font-extrabold text-foreground tabular">{user.openLeadsCount ?? 0}</p>
          </div>
          <div className="p-3 rounded-xl border border-border bg-muted/25 space-y-0.5">
            <p className="text-[11px] text-muted-foreground">Direct Reports</p>
            <p className="text-lg font-extrabold text-foreground tabular">{user.directReportsCount ?? 0}</p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Mail className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono text-foreground truncate">{user.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono text-foreground">{user.phone || "No phone added"}</span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Briefcase className="h-3.5 w-3.5 shrink-0" />
            <span>
              Reports to:{" "}
              <strong className="text-foreground font-semibold">{user.reportsToName || "Top-level (None)"}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              Two-Factor Auth:{" "}
              <strong className={user.twoFactorEnabled ? "text-emerald-600 font-semibold" : "text-foreground font-semibold"}>
                {user.twoFactorEnabled ? "Enabled (Email OTP)" : "Optional / Off"}
              </strong>
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-muted-foreground">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Last active: <strong className="text-foreground font-semibold">{formatRelativeTime(user.lastSeenAt)}</strong>
            </span>
          </div>
        </div>

        <Separator />

        {/* Roles & Teams */}
        <div className="space-y-3 text-xs">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Assigned Roles</p>
            <div className="flex flex-wrap gap-1.5">
              {roles.map((r) => (
                <span
                  key={r.id || r.name}
                  className={cn("px-2 py-0.5 rounded-md border text-[11px] font-semibold", getRoleBadgeClass(r.name))}
                >
                  {getRoleDisplayLabel(r.name)}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Teams</p>
            {user.teams?.length ? (
              <div className="flex flex-wrap gap-1.5">
                {user.teams.map((t) => {
                  const swatch = getTeamColorOption(t.color);
                  return (
                    <span
                      key={t.id}
                      className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold", swatch.pill)}
                    >
                      <Users className="h-3 w-3" />
                      {t.name}
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted-foreground">Not assigned to any team.</p>
            )}
          </div>
        </div>

        <Separator />

        {/* Audit History */}
        <div className="space-y-2.5 text-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Account &amp; Access Audit Trail
          </p>
          {loadingActivity ? (
            <div className="flex items-center gap-2 py-4 text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading history...
            </div>
          ) : activityError ? (
            <div className="flex items-center justify-between gap-2 py-2">
              <div className="flex items-center gap-2 text-muted-foreground">
                <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                <span>Could not load activity.</span>
              </div>
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => fetchActivity(user.id)}>
                <RefreshCw className="h-3 w-3" /> Retry
              </Button>
            </div>
          ) : activity.length === 0 ? (
            <p className="text-muted-foreground py-2">No security or membership events recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {activity.map((item) => (
                <li key={item.id} className="p-2.5 rounded-lg border border-border bg-muted/20 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {item.action}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-foreground">{item.summary}</p>
                  {item.actorName && (
                    <p className="text-[10px] text-muted-foreground">By {item.actorName}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
