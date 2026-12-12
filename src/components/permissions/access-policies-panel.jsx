"use client";

import React, { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GitBranch, Loader2, Lock, Save, ShieldCheck } from "lucide-react";
import { settingsApi } from "@/lib/api/users";
import { toast } from "sonner";
import { isSystemRole } from "./perm-ui-helpers";

export function AccessPoliciesPanel({ roles = [], canEditSettings, onPoliciesUpdated }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [hierarchyMode, setHierarchyMode] = useState("HIERARCHICAL");
  const [maxHierarchyDepth, setMaxHierarchyDepth] = useState(3);
  const [enforce2faGlobal, setEnforce2faGlobal] = useState(false);
  const [autoAssignLeads, setAutoAssignLeads] = useState(true);
  const [role2faMap, setRole2faMap] = useState({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    settingsApi
      .getTenant()
      .then((res) => {
        if (!active || !res) return;
        setHierarchyMode(res.hierarchyMode || "HIERARCHICAL");
        setMaxHierarchyDepth(res.maxHierarchyDepth || 3);
        setEnforce2faGlobal(Boolean(res.enforce2faGlobal));
        setAutoAssignLeads(res.autoAssignLeads !== false);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const map = {};
    roles.forEach((r) => {
      map[r.name] = Boolean(r.require2fa);
    });
    setRole2faMap(map);
  }, [roles]);

  const handleSavePolicies = async () => {
    setSaving(true);
    try {
      await settingsApi.updateTenant({
        hierarchyMode,
        maxHierarchyDepth: Number(maxHierarchyDepth),
        enforce2faGlobal,
        autoAssignLeads,
      });

      const custom2faMap = {};
      roles.forEach((r) => {
        if (!isSystemRole(r)) {
          custom2faMap[r.name] = Boolean(role2faMap[r.name]);
        }
      });
      if (Object.keys(custom2faMap).length > 0) {
        await settingsApi.enforceRoles2fa(custom2faMap);
      }

      toast.success("Workspace access & security policies saved.");
      onPoliciesUpdated?.();
    } catch (err) {
      toast.error(err?.message || "Failed to save policies.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading workspace access policies...
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      <Card className="p-5 bg-card border border-border rounded-xl space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-sm text-foreground">Data Visibility &amp; Org Hierarchy</h3>
              <p className="text-[11px] text-muted-foreground">Controls how leads, calls, and users scope across reporting chains.</p>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] font-bold">{hierarchyMode}</Badge>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="policy-hierarchy-mode" className="text-xs font-semibold">Workspace Hierarchy Mode</Label>
            <Select
              value={hierarchyMode}
              disabled={!canEditSettings}
              onValueChange={setHierarchyMode}
            >
              <SelectTrigger id="policy-hierarchy-mode" className="h-9 text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="HIERARCHICAL" className="text-xs">
                  Hierarchical (Enforce Reports-To &amp; Role Scopes)
                </SelectItem>
                <SelectItem value="FLAT" className="text-xs">
                  Flat Organization (Everyone Sees All Workspace Leads)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="policy-depth" className="text-xs font-semibold">Max Reporting Chain Depth</Label>
            <Select
              value={String(maxHierarchyDepth)}
              disabled={!canEditSettings || hierarchyMode === "FLAT"}
              onValueChange={(v) => setMaxHierarchyDepth(Number(v))}
            >
              <SelectTrigger id="policy-depth" className="h-9 text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((d) => (
                  <SelectItem key={d} value={String(d)} className="text-xs">
                    {d} Level{d > 1 ? "s" : ""} {d === 3 ? "(Recommended: Branch Head → TL → Agent)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/25">
            <div>
              <p className="font-semibold text-foreground">Auto-Assign Inbound Leads</p>
              <p className="text-[11px] text-muted-foreground">Route new leads to the least-loaded active rep automatically.</p>
            </div>
            <Switch
              checked={autoAssignLeads}
              disabled={!canEditSettings}
              onCheckedChange={setAutoAssignLeads}
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 bg-card border border-border rounded-xl space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-sm text-foreground">Two-Factor Security Enforcement</h3>
              <p className="text-[11px] text-muted-foreground">Require OTP verification globally or by custom role.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/25">
          <div>
            <p className="font-semibold text-foreground">Enforce 2FA for Entire Workspace</p>
            <p className="text-[11px] text-muted-foreground">Overrides user and role settings; every sign-in requires email OTP.</p>
          </div>
          <Switch
            checked={enforce2faGlobal}
            disabled={!canEditSettings}
            onCheckedChange={setEnforce2faGlobal}
          />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Per-Role 2FA Policy</p>
          <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border/60">
            {roles.map((r) => {
              const locked = isSystemRole(r);
              return (
                <div key={r.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-foreground truncate">{r.name}</span>
                    {locked && (
                      <Badge variant="outline" className="text-[9px] gap-1 text-muted-foreground">
                        <Lock className="h-2.5 w-2.5" />
                        System
                      </Badge>
                    )}
                  </div>
                  <Switch
                    aria-label={`Require 2FA for ${r.name}`}
                    checked={Boolean(role2faMap[r.name])}
                    disabled={locked || !canEditSettings}
                    onCheckedChange={(val) => setRole2faMap((prev) => ({ ...prev, [r.name]: val }))}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {canEditSettings && (
          <div className="flex justify-end pt-1">
            <Button type="button" size="sm" disabled={saving} onClick={handleSavePolicies} className="gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Security Policies
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
