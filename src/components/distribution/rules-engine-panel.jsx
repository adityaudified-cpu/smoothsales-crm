"use client";

import React, { useEffect, useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Pencil,
  Trash2,
  ToggleLeft,
  ToggleRight,
  GitBranch,
  ChevronUp,
  ChevronDown,
  X,
  Zap,
  Users,
  User,
  Layers,
  Info,
} from "lucide-react";
import { teamsApi, usersApi } from "@/lib/api/users";
import { cn } from "@/lib/utils";
import { usePersistedState } from "@/lib/hooks/use-persisted-state";
import { toast } from "sonner";

const RULES_STORAGE_KEY = "smoothsales_distribution_rules_v1";

const CONDITION_FIELDS = [
  "Source",
  "City",
  "Budget",
  "Stage",
  "Language",
  "Campaign",
  "Product",
  "Priority",
];

const ALLOCATION_METHODS = [
  {
    value: "round_robin",
    label: "Round Robin (Take Turns)",
    description: "Each telecaller gets one lead at a time, cycling through the team equally.",
  },
  {
    value: "fifo",
    label: "Oldest Lead First",
    description: "The lead that has been waiting the longest gets assigned first.",
  },
  {
    value: "load_balanced",
    label: "Least Busy Telecaller",
    description: "Always gives the lead to whoever currently has the fewest active leads.",
  },
  {
    value: "sticky",
    label: "Always Same Person",
    description: "Every matching lead always goes to one specific telecaller or team leader.",
  },
];

const DEFAULT_RULES = [
  {
    id: "rule-default-1",
    name: "Meta Ads → Round Robin",
    active: true,
    priority: 1,
    conditions: [{ field: "Source", operator: "equals", value: "Meta Ads" }],
    logic: "AND",
    target: { type: "pool", id: null, label: "Lead Pool" },
    allocationMethod: "round_robin",
  },
  {
    id: "rule-default-2",
    name: "High Budget → Senior Closer",
    active: true,
    priority: 2,
    conditions: [{ field: "Budget", operator: "equals", value: "> ₹1 Cr" }],
    logic: "AND",
    target: { type: "pool", id: null, label: "Lead Pool" },
    allocationMethod: "load_balanced",
  },
];

function ConditionRow({ index, condition, onChangeField, onChangeValue, onRemove, canRemove }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] font-bold text-muted-foreground w-5 text-right shrink-0">
        {index + 1}.
      </span>
      <select
        value={condition.field}
        onChange={(e) => onChangeField(e.target.value)}
        className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary flex-1"
      >
        {CONDITION_FIELDS.map((f) => (
          <option key={f} value={f}>{f}</option>
        ))}
      </select>
      <span className="text-[10px] text-muted-foreground shrink-0">equals</span>
      <Input
        value={condition.value}
        onChange={(e) => onChangeValue(e.target.value)}
        placeholder="value…"
        className="h-8 text-xs bg-background flex-1"
      />
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function RuleBuilderSheet({ open, onOpenChange, initialRule, defaultPriority = 1, onSaveRule, teams, users }) {
  const [logic, setLogic] = useState("AND");

  const { register, control, handleSubmit, watch, setValue, reset } = useForm({
    defaultValues: {
      name: "",
      targetType: "pool",
      targetId: "",
      allocationMethod: "round_robin",
      priority: defaultPriority,
      conditions: [{ field: "Source", operator: "equals", value: "" }],
    },
  });

  const { fields, append, remove, update } = useFieldArray({ control, name: "conditions" });
  const targetType = watch("targetType");
  const allocationMethod = watch("allocationMethod");

  useEffect(() => {
    if (!open) return;
    if (initialRule) {
      reset({
        name: initialRule.name || "",
        targetType: initialRule.target?.type || "pool",
        targetId: initialRule.target?.id || "",
        allocationMethod: initialRule.allocationMethod || "round_robin",
        priority: initialRule.priority || defaultPriority,
        conditions: initialRule.conditions?.length
          ? initialRule.conditions.map((c) => ({ field: c.field || "Source", operator: "equals", value: c.value || "" }))
          : [{ field: "Source", operator: "equals", value: "" }],
      });
      setLogic(initialRule.logic || "AND");
    } else {
      reset({
        name: "",
        targetType: "pool",
        targetId: "",
        allocationMethod: "round_robin",
        priority: defaultPriority,
        conditions: [{ field: "Source", operator: "equals", value: "" }],
      });
      setLogic("AND");
    }
  }, [open, initialRule, defaultPriority, reset]);

  const onSubmit = (data) => {
    let targetLabel = "Lead Pool";
    if (data.targetType === "team") {
      const team = teams.find((t) => t.id === data.targetId);
      targetLabel = team ? team.name : "Team";
    } else if (data.targetType === "user") {
      const user = users.find((u) => u.id === data.targetId);
      targetLabel = user ? user.name : "User";
    }
    onSaveRule({
      id: initialRule ? initialRule.id : `rule-${Date.now()}`,
      name: data.name,
      active: initialRule ? initialRule.active : true,
      priority: Number(data.priority),
      conditions: data.conditions,
      logic,
      target: { type: data.targetType, id: data.targetType === "pool" ? null : data.targetId, label: targetLabel },
      allocationMethod: data.allocationMethod,
    });
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col h-full bg-card">
        <SheetHeader className="p-6 border-b border-border text-left">
          <SheetTitle className="font-heading font-extrabold text-lg text-foreground">
            {initialRule ? "Edit Rule" : "Create New Rule"}
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            {initialRule ? "Update when this rule applies and what happens." : "Tell the system: when a lead matches certain conditions, who should get it?"}
          </SheetDescription>
        </SheetHeader>

        <form id="rule-builder-form" onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* Rule Name */}
          <div className="space-y-1.5">
            <Label htmlFor="rule-name" className="text-xs font-semibold">Rule Name <span className="text-muted-foreground font-normal">(e.g. "Meta Ads → Rahul")</span></Label>
            <Input
              id="rule-name"
              {...register("name", { required: true })}
              placeholder="e.g. Meta Ads → Jaipur Team"
              className="h-8 text-xs bg-background"
            />
          </div>

          {/* Conditions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">When lead matches... <span className="text-muted-foreground font-normal">(conditions)</span></Label>
              <span className="text-[11px] text-muted-foreground">{fields.length} / 5</span>
            </div>
            <div className="space-y-2">
              {fields.map((field, index) => (
                <React.Fragment key={field.id}>
                  <ConditionRow
                    index={index}
                    condition={field}
                    onChangeField={(val) => update(index, { ...field, field: val })}
                    onChangeValue={(val) => update(index, { ...field, value: val })}
                    onRemove={() => remove(index)}
                    canRemove={fields.length > 1}
                  />
                  {index < fields.length - 1 && (
                    <div className="flex items-center gap-2 pl-7">
                      <div className="h-px flex-1 bg-border" />
                      <div className="flex rounded-md border border-border overflow-hidden text-[10px] font-bold">
                        {["AND", "OR"].map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setLogic(l)}
                            className={cn(
                              "px-2.5 py-0.5 transition-colors",
                              logic === l ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"
                            )}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                      <div className="h-px flex-1 bg-border" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fields.length < 5 && append({ field: "Source", operator: "equals", value: "" })}
              disabled={fields.length >= 5}
              className="h-7 text-xs gap-1"
            >
              <Plus className="h-3 w-3" />
              Add Condition
            </Button>
          </div>

          {/* Target */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold">Assign to...</Label>
            <Controller
              name="targetType"
              control={control}
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-4">
                  {[
                    { value: "pool", label: "Lead Pool", icon: Layers },
                    { value: "team", label: "Team", icon: Users },
                    { value: "user", label: "Specific User", icon: User },
                  ].map(({ value, label, icon: Icon }) => (
                    <div key={value} className="flex items-center gap-1.5">
                      <RadioGroupItem value={value} id={`target-${value}`} />
                      <Label htmlFor={`target-${value}`} className="text-xs font-normal cursor-pointer flex items-center gap-1">
                        <Icon className="h-3 w-3" />{label}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}
            />
            {targetType === "team" && teams.length > 0 && (
              <Controller
                name="targetId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="Select Team" />
                    </SelectTrigger>
                    <SelectContent>
                      {teams.map((t) => (
                        <SelectItem key={t.id} value={t.id} className="text-xs">
                          {t.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
            {targetType === "user" && users.length > 0 && (
              <Controller
                name="targetId"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger className="h-8 text-xs bg-background">
                      <SelectValue placeholder="Select User" />
                    </SelectTrigger>
                    <SelectContent>
                      {users.map((u) => (
                        <SelectItem key={u.id} value={u.id} className="text-xs">
                          {u.name} ({u.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </div>

          {/* Allocation Method */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">How should leads be assigned?</Label>
            <div className="space-y-2">
              {ALLOCATION_METHODS.map((opt) => {
                const isSelected = allocationMethod === opt.value;
                return (
                  <div
                    key={opt.value}
                    onClick={() => setValue("allocationMethod", opt.value)}
                    className={cn(
                      "p-3 rounded-md border text-xs cursor-pointer transition-colors",
                      isSelected ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40"
                    )}
                  >
                    <div className="font-semibold text-foreground">{opt.label}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{opt.description}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-1.5">
            <Label htmlFor="rule-priority" className="text-xs font-semibold">Priority Rank (1 = First)</Label>
            <Input
              id="rule-priority"
              type="number"
              min={1}
              {...register("priority", { required: true })}
              className="h-8 text-xs bg-background w-28 font-mono"
            />
          </div>
        </form>

        <div className="p-4 border-t border-border bg-card flex items-center justify-end gap-2 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">
            Cancel
          </Button>
          <Button type="submit" form="rule-builder-form" size="sm" className="h-8 text-xs font-medium">
            Save Rule
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function RulesEnginePanel({ addLog }) {
  const [rules, setRules] = usePersistedState(RULES_STORAGE_KEY, DEFAULT_RULES);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([teamsApi.list({ active: true }), usersApi.assignable()]).then(([t, u]) => {
      if (!active) return;
      if (t.status === "fulfilled" && Array.isArray(t.value)) setTeams(t.value);
      if (u.status === "fulfilled") {
        const arr = u.value;
        setUsers(Array.isArray(arr) ? arr : arr?.items || arr?.content || []);
      }
    });
    return () => { active = false; };
  }, []);

  const safeRules = Array.isArray(rules) ? rules : DEFAULT_RULES;
  const sortedRules = [...safeRules].sort((a, b) => a.priority - b.priority);

  const handleSaveRule = (rule) => {
    setRules((cur) => {
      const arr = Array.isArray(cur) ? cur : [];
      const idx = arr.findIndex((r) => r.id === rule.id);
      if (idx >= 0) {
        const next = [...arr];
        next[idx] = rule;
        return next;
      }
      return [...arr, rule];
    });
    addLog?.(`Rule "${rule.name}" ${editingRule ? "updated" : "created"}`);
    toast.success(editingRule ? "Rule updated" : "Rule created");
  };

  const handleToggle = (id) => {
    setRules((cur) =>
      (Array.isArray(cur) ? cur : []).map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      )
    );
  };

  const handleDelete = (id) => {
    setRules((cur) => (Array.isArray(cur) ? cur : []).filter((r) => r.id !== id));
    toast.success("Rule deleted");
  };

  const handleMovePriority = (id, direction) => {
    setRules((cur) => {
      const arr = [...(Array.isArray(cur) ? cur : [])].sort((a, b) => a.priority - b.priority);
      const idx = arr.findIndex((r) => r.id === id);
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= arr.length) return cur;
      const newArr = [...arr];
      const tmp = newArr[idx].priority;
      newArr[idx] = { ...newArr[idx], priority: newArr[swapIdx].priority };
      newArr[swapIdx] = { ...newArr[swapIdx], priority: tmp };
      return newArr;
    });
  };

  const methodBadge = (method) => {
    const map = {
      round_robin: { label: "Round Robin", cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800" },
      fifo: { label: "Oldest First", cls: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800" },
      load_balanced: { label: "Least Busy", cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" },
      sticky: { label: "Always Same", cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800" },
    };
    const m = map[method] || { label: method, cls: "bg-muted text-muted-foreground border-border" };
    return (
      <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold", m.cls)}>
        {m.label}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-foreground">Auto-Assignment Rules</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Rules run in order (top to bottom). The first matching rule wins.
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 gap-1.5 text-xs font-medium"
          onClick={() => { setEditingRule(null); setSheetOpen(true); }}
        >
          <Plus className="h-3.5 w-3.5" />
          New Rule
        </Button>
      </div>

      {/* Engine Status Banner */}
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
          <Zap className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground">Auto-Assignment is Active</p>
          <p className="text-[11px] text-muted-foreground">
            {sortedRules.filter((r) => r.active).length} rule{sortedRules.filter((r) => r.active).length !== 1 ? "s" : ""} active · runs automatically when a new lead arrives
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">On</span>
        </div>
      </div>

      {/* Backend sync notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 px-3.5 py-2.5">
        <Info className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
        <p className="text-[11px] text-amber-800 dark:text-amber-300">
          <strong>How it works:</strong> When a new lead arrives, the system checks these rules in order. The first rule that matches decides which telecaller gets the lead. If no rule matches, the lead goes to whoever has the fewest leads.
        </p>
      </div>

      {/* Rules List */}
      {sortedRules.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-14 text-center">
          <GitBranch className="h-8 w-8 text-muted-foreground/40 mb-3" />
          <p className="text-sm font-semibold text-foreground">No rules set up yet</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Create a rule to automatically send leads to the right telecaller — for example, all Meta Ads leads go to Rahul, or all Delhi leads go to the Delhi team.
          </p>
          <Button
            size="sm"
            className="mt-4 h-8 gap-1.5 text-xs"
            onClick={() => { setEditingRule(null); setSheetOpen(true); }}
          >
            <Plus className="h-3.5 w-3.5" />
            Create First Rule
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-[11px] font-semibold text-muted-foreground">
                <th className="px-4 py-2.5 w-10">Order</th>
                <th className="px-3 py-2.5">Rule Name</th>
                <th className="px-3 py-2.5">When this matches...</th>
                <th className="px-3 py-2.5">Assign to</th>
                <th className="px-3 py-2.5">How to assign</th>
                <th className="px-3 py-2.5 text-center">Active?</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {sortedRules.map((rule, idx) => (
                <tr
                  key={rule.id}
                  className={cn(
                    "transition-colors hover:bg-muted/20",
                    !rule.active && "opacity-50"
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMovePriority(rule.id, "up")}
                        disabled={idx === 0}
                        className="h-4 w-4 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-20"
                      >
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <span className="text-[11px] font-bold text-muted-foreground tabular-nums">{rule.priority}</span>
                      <button
                        type="button"
                        onClick={() => handleMovePriority(rule.id, "down")}
                        disabled={idx === sortedRules.length - 1}
                        className="h-4 w-4 flex items-center justify-center rounded text-muted-foreground hover:text-foreground disabled:opacity-20"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-semibold text-foreground">{rule.name}</span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(rule.conditions || []).map((c, i) => (
                        <span key={i} className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {c.field} = {c.value || "—"}
                        </span>
                      ))}
                      {(rule.conditions || []).length > 1 && (
                        <span className="text-[10px] text-muted-foreground font-bold">{rule.logic}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px] text-muted-foreground whitespace-nowrap">
                    {rule.target?.label || "Lead Pool"}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    {methodBadge(rule.allocationMethod)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggle(rule.id)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors",
                        rule.active
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                          : "bg-muted text-muted-foreground border-border"
                      )}
                    >
                      {rule.active ? (
                        <><ToggleRight className="h-3 w-3" /> Active</>
                      ) : (
                        <><ToggleLeft className="h-3 w-3" /> Paused</>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => { setEditingRule(rule); setSheetOpen(true); }}
                        className="h-7 px-2 text-[10px] gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(rule.id)}
                        className="h-7 px-2 text-[10px] gap-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t border-border bg-muted/10 px-4 py-2 text-[11px] text-muted-foreground">
            <span>{sortedRules.filter((r) => r.active).length} active · {sortedRules.filter((r) => !r.active).length} paused</span>
            <span>Use the ↑↓ arrows to change which rule runs first.</span>
          </div>
        </div>
      )}

      <RuleBuilderSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        initialRule={editingRule}
        defaultPriority={sortedRules.length + 1}
        onSaveRule={handleSaveRule}
        teams={teams}
        users={users}
      />
    </div>
  );
}
