"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChevronDown, ChevronRight, GitBranch, Info, Pencil, Users } from "lucide-react";
import { getInitials, getRoleBadgeClass, getRoleDisplayLabel, PRESENCE_META } from "./team-ui-helpers";
import { cn } from "@/lib/utils";

function TreeNode({
  node,
  childrenMap,
  depth,
  collapsedIds,
  onToggleCollapse,
  onInspect,
  onEdit,
  canEdit,
}) {
  const children = childrenMap.get(node.id) || [];
  const hasChildren = children.length > 0;
  const isCollapsed = collapsedIds.has(node.id);
  const presence = PRESENCE_META[node.status] || PRESENCE_META.OFFLINE;

  return (
    <li className="space-y-2">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card hover:border-primary/40 transition-colors",
          !node.active && "opacity-65"
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => onToggleCollapse(node.id)}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? `Expand ${node.fullName}` : `Collapse ${node.fullName}`}
              className="h-6 w-6 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted shrink-0"
            >
              {isCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-6 shrink-0 flex justify-center text-border">•</span>
          )}

          <div className="relative shrink-0">
            <Avatar className="h-8 w-8 border border-border">
              <AvatarFallback className="text-[11px] font-bold bg-primary text-primary-foreground">
                {getInitials(node.fullName)}
              </AvatarFallback>
            </Avatar>
            <span
              title={presence.label}
              className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card", presence.dotClass)}
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onInspect?.(node)}
                className="font-semibold text-xs text-foreground hover:text-primary text-left truncate"
              >
                {node.fullName}
              </button>
              <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-semibold border", getRoleBadgeClass(node.role))}>
                {getRoleDisplayLabel(node.role)}
              </span>
              {!node.active && (
                <Badge variant="destructive" className="text-[9px] px-1.5 py-0">Inactive</Badge>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {node.designation || node.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[11px]">
          {hasChildren && (
            <Badge variant="outline" className="gap-1 tabular text-[10px]">
              <Users className="h-3 w-3" />
              {children.length} direct
            </Badge>
          )}
          <Badge variant="outline" className="tabular text-[10px] font-mono">
            {node.openLeadsCount ?? 0} leads
          </Badge>
          {canEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              aria-label={`Edit ${node.fullName}`}
              onClick={() => onEdit?.(node)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {hasChildren && !isCollapsed && depth < 8 && (
        <ul className="pl-5 sm:pl-7 ml-3 border-l border-border space-y-2">
          {children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              childrenMap={childrenMap}
              depth={depth + 1}
              collapsedIds={collapsedIds}
              onToggleCollapse={onToggleCollapse}
              onInspect={onInspect}
              onEdit={onEdit}
              canEdit={canEdit}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function OrgHierarchyTree({
  users = [],
  hierarchyMode = "HIERARCHICAL",
  canEdit,
  onInspect,
  onEdit,
  onOpenPolicies,
}) {
  const [collapsedIds, setCollapsedIds] = useState(new Set());

  const { roots, childrenMap } = useMemo(() => {
    const byId = new Map(users.map((u) => [u.id, u]));
    const children = new Map();
    const rootNodes = [];

    users.forEach((u) => {
      if (u.reportsToId && byId.has(u.reportsToId) && u.reportsToId !== u.id) {
        if (!children.has(u.reportsToId)) children.set(u.reportsToId, []);
        children.get(u.reportsToId).push(u);
      } else {
        rootNodes.push(u);
      }
    });

    return { roots: rootNodes, childrenMap: children };
  }, [users]);

  const toggleCollapse = useCallback((id) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  return (
    <div className="space-y-4">
      <Card className="p-3.5 border border-border bg-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs">
          <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <GitBranch className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">Reporting Hierarchy Mode:</span>
              <Badge variant="outline" className="text-[10px] font-bold">
                {hierarchyMode}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {hierarchyMode === "FLAT"
                ? "Flat mode is active: all team members can view workspace-wide leads regardless of reporting line."
                : "Hierarchical mode is active: managers automatically inherit lead visibility down their reporting tree."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setCollapsedIds(new Set())}
          >
            Expand All
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => setCollapsedIds(new Set(Array.from(childrenMap.keys())))}
          >
            Collapse All
          </Button>
          {onOpenPolicies ? (
            <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={onOpenPolicies}>
              <Info className="h-3 w-3" />
              Policy Settings
            </Button>
          ) : (
            <Link href="/settings/access?section=permissions&tab=policies">
              <Button type="button" variant="outline" size="sm" className="h-7 text-xs gap-1">
                <Info className="h-3 w-3" />
                Policy Settings
              </Button>
            </Link>
          )}
        </div>
      </Card>

      {roots.length === 0 ? (
        <Card className="p-10 text-center text-xs text-muted-foreground border-dashed">
          No users available to map hierarchy.
        </Card>
      ) : (
        <ul className="space-y-2.5">
          {roots.map((root) => (
            <TreeNode
              key={root.id}
              node={root}
              childrenMap={childrenMap}
              depth={0}
              collapsedIds={collapsedIds}
              onToggleCollapse={toggleCollapse}
              onInspect={onInspect}
              onEdit={onEdit}
              canEdit={canEdit}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
