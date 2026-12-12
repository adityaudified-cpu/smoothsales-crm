"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Search, X, Repeat, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { customersApi } from "@/lib/api/customers";
import { followupsApi } from "@/lib/api/followups";
import {
  CHANNEL_OPTIONS,
  FOLLOWUP_TYPES,
  PRIORITY_META,
  REMINDER_OFFSET_OPTIONS,
  REPEAT_OPTIONS,
  TYPE_META,
  extractApiError,
  formatLocalDateInput,
  formatLocalTimeInput,
  getQuickPresets,
} from "./followup-constants";

function defaultDateTime() {
  const d = new Date();
  d.setHours(d.getHours() + 2, 0, 0, 0);
  return {
    date: formatLocalDateInput(d),
    time: formatLocalTimeInput(d),
  };
}

export function FollowupFormDialog({
  open,
  onOpenChange,
  editingItem = null,
  defaultCustomer = null,
  assignableUsers = [],
  onSaved,
}) {
  const isEditing = Boolean(editingItem?.id);

  const [customerSearch, setCustomerSearch] = useState("");
  const [leadResults, setLeadResults] = useState([]);
  const [searchingLeads, setSearchingLeads] = useState(false);
  const [selectedLead, setSelectedLead] = useState(null);

  const [title, setTitle] = useState("");
  const [type, setType] = useState("FOLLOW_UP");
  const [priority, setPriority] = useState("NORMAL");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("10:00");
  const [assignedUserId, setAssignedUserId] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [offsetMinutes, setOffsetMinutes] = useState(15);
  const [channels, setChannels] = useState(["IN_APP"]);
  const [repeatType, setRepeatType] = useState("NONE");
  const [repeatIntervalDays, setRepeatIntervalDays] = useState("3");
  const [repeatCount, setRepeatCount] = useState("");
  const [repeatUntilDate, setRepeatUntilDate] = useState("");
  const [autoCompleteOnReply, setAutoCompleteOnReply] = useState(false);
  const [checklistInput, setChecklistInput] = useState("");
  const [checklistItems, setChecklistItems] = useState([]);
  const [saving, setSaving] = useState(false);

  // Hydrate initial values when opening
  useEffect(() => {
    if (!open) return;

    if (editingItem?.id) {
      setSelectedLead(
        editingItem.customerId
          ? {
              id: editingItem.customerId,
              name: editingItem.customerName || "Lead",
              phone: editingItem.customerPhone || "",
            }
          : null
      );
      setTitle(editingItem.title || "");
      setType(editingItem.type || "FOLLOW_UP");
      setPriority(editingItem.priority || "NORMAL");
      setDate(formatLocalDateInput(editingItem.dueAt));
      setTime(formatLocalTimeInput(editingItem.dueAt));
      setAssignedUserId(editingItem.userId || "");
      setLocation(editingItem.location || "");
      setDescription(editingItem.description || "");
      setNotes(editingItem.notes || "");
      setOffsetMinutes(
        editingItem.reminderOffsetMinutes != null ? Number(editingItem.reminderOffsetMinutes) : 15
      );
      setChannels(
        editingItem.reminderChannels
          ? String(editingItem.reminderChannels)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : ["IN_APP"]
      );
      setRepeatType(editingItem.repeatType || "NONE");
      setRepeatIntervalDays(
        editingItem.repeatIntervalDays ? String(editingItem.repeatIntervalDays) : "3"
      );
      setRepeatCount(editingItem.repeatCount ? String(editingItem.repeatCount) : "");
      setRepeatUntilDate(
        editingItem.repeatUntil ? formatLocalDateInput(editingItem.repeatUntil) : ""
      );
      setAutoCompleteOnReply(Boolean(editingItem.autoCompleteOnReply));
      setChecklistItems([]);
      setChecklistInput("");
      setCustomerSearch("");
      setLeadResults([]);
      setSaving(false);
    } else {
      const defaults = defaultDateTime();
      setSelectedLead(
        defaultCustomer?.id
          ? {
              id: defaultCustomer.id,
              name: defaultCustomer.lead_name || defaultCustomer.name || defaultCustomer.fullName,
              phone: defaultCustomer.mobile_number || defaultCustomer.phone || "",
            }
          : null
      );
      setTitle("");
      setType("FOLLOW_UP");
      setPriority("NORMAL");
      setDate(defaults.date);
      setTime(defaults.time);
      setAssignedUserId("");
      setLocation("");
      setDescription("");
      setNotes("");
      setOffsetMinutes(15);
      setChannels(["IN_APP"]);
      setRepeatType("NONE");
      setRepeatIntervalDays("3");
      setRepeatCount("");
      setRepeatUntilDate("");
      setAutoCompleteOnReply(false);
      setChecklistItems([]);
      setChecklistInput("");
      setCustomerSearch("");
      setLeadResults([]);
      setSaving(false);
    }
  }, [open, editingItem, defaultCustomer]);

  // Async searchable lead picker (only when no locked defaultCustomer & not editing)
  useEffect(() => {
    if (!open || isEditing || defaultCustomer?.id || selectedLead?.id) return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      setSearchingLeads(true);
      try {
        const res = customerSearch.trim()
          ? await customersApi.search(customerSearch.trim(), { page: 0, size: 15 })
          : await customersApi.list({ page: 0, size: 15 });
        if (!cancelled) {
          setLeadResults(res?.items || res?.content || []);
        }
      } catch {
        if (!cancelled) setLeadResults([]);
      } finally {
        if (!cancelled) setSearchingLeads(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [open, isEditing, defaultCustomer, selectedLead, customerSearch]);

  const toggleChannel = (channelValue) => {
    setChannels((prev) => {
      if (prev.includes(channelValue)) {
        return prev.length > 1 ? prev.filter((c) => c !== channelValue) : prev;
      }
      return [...prev, channelValue];
    });
  };

  const applyPreset = (preset) => {
    setDate(formatLocalDateInput(preset.date));
    setTime(formatLocalTimeInput(preset.date));
  };

  const addChecklistDraft = () => {
    const trimmed = checklistInput.trim();
    if (!trimmed) return;
    setChecklistItems((prev) => [...prev, trimmed]);
    setChecklistInput("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !date || !time) {
      toast.error("Title, date, and time are required");
      return;
    }

    const dueLocal = new Date(`${date}T${time}:00`);
    if (Number.isNaN(dueLocal.getTime())) {
      toast.error("Please choose a valid date and time");
      return;
    }

    let repeatUntilIso = null;
    if (repeatType !== "NONE" && repeatUntilDate) {
      if (repeatUntilDate < date) {
        toast.error("Recurrence end date cannot be before the due date");
        return;
      }
      const endOfDay = new Date(`${repeatUntilDate}T23:59:59`);
      if (!Number.isNaN(endOfDay.getTime())) {
        repeatUntilIso = endOfDay.toISOString();
      }
    }

    const trimmedDesc = description.trim();
    const trimmedNotes = notes.trim();
    const trimmedLocation = location.trim();

    const payload = {
      title: title.trim(),
      description: isEditing ? trimmedDesc : trimmedDesc || null,
      notes: isEditing ? trimmedNotes : trimmedNotes || null,
      dueAt: dueLocal.toISOString(),
      type,
      priority,
      location: isEditing ? trimmedLocation : trimmedLocation || null,
      reminderOffsetMinutes: Number(offsetMinutes),
      reminderChannels: channels.join(","),
      repeatType,
      ...(repeatType === "CUSTOM"
        ? { repeatIntervalDays: Math.max(1, Number(repeatIntervalDays) || 1) }
        : {}),
      ...(repeatType !== "NONE" && repeatCount ? { repeatCount: Number(repeatCount) } : {}),
      ...(repeatUntilIso ? { repeatUntil: repeatUntilIso } : {}),
      ...(isEditing && repeatType !== "NONE"
        ? { clearRepeatCount: !repeatCount, clearRepeatUntil: !repeatUntilDate }
        : {}),
      autoCompleteOnReply,
      ...(assignedUserId ? { assignedUserId } : {}),
    };

    setSaving(true);
    try {
      let saved;
      if (isEditing) {
        saved = await followupsApi.update(editingItem.id, payload);
        toast.success("Follow-up updated");
      } else {
        saved = await followupsApi.create({
          ...payload,
          customerId: selectedLead?.id || null,
          ...(checklistItems.length > 0 ? { checklistItems } : {}),
        });
        toast.success("Follow-up scheduled");
      }
      onOpenChange(false);
      onSaved?.(saved);
    } catch (err) {
      toast.error(extractApiError(err, "Could not save follow-up"));
    } finally {
      setSaving(false);
    }
  };

  const presets = getQuickPresets();
  const hasAssigneeInList =
    !assignedUserId || assignableUsers.some((u) => u.id === assignedUserId);
  const hasOffsetInOptions = REMINDER_OFFSET_OPTIONS.some(
    (opt) => Number(opt.value) === Number(offsetMinutes)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90dvh] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 pr-10 border-b border-border/60 shrink-0">
          <DialogTitle className="text-base">
            {isEditing ? "Edit Follow-up" : "Schedule Follow-up"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Configure lead linkage, priority, multi-channel advance alert, and optional recurrence.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-3.5 space-y-3.5">
          {/* Lead selection (create mode) or display badge */}
          {!isEditing && !defaultCustomer?.id ? (
            <div className="space-y-1.5">
              <label htmlFor="followup-lead-search" className="text-xs font-medium text-foreground">
                Lead (optional for standalone task)
              </label>
              {selectedLead ? (
                <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs">
                  <div className="min-w-0 truncate">
                    <span className="font-semibold text-foreground">{selectedLead.name}</span>
                    {selectedLead.phone && (
                      <span className="ml-2 text-muted-foreground">{selectedLead.phone}</span>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedLead(null)}
                    className="h-6 px-2 text-xs"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      id="followup-lead-search"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search lead by name, phone, email..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="max-h-32 overflow-y-auto rounded-md border border-border divide-y divide-border/60 bg-background">
                    {searchingLeads ? (
                      <div className="px-3 py-2 text-[11px] text-muted-foreground">Searching leads...</div>
                    ) : leadResults.length === 0 ? (
                      <div className="px-3 py-2 text-[11px] text-muted-foreground">No matching leads found</div>
                    ) : (
                      leadResults.map((c) => {
                        const fullName =
                          c.fullName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Unnamed";
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedLead({ id: c.id, name: fullName, phone: c.phone || "" })}
                            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-muted/60 focus-visible:outline-none focus-visible:bg-muted"
                          >
                            <span className="font-medium truncate">{fullName}</span>
                            <span className="text-[11px] text-muted-foreground ml-2 shrink-0">
                              {c.phone || c.stage || ""}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : selectedLead ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs">
              <span>
                Lead: <strong className="text-foreground">{selectedLead.name}</strong>
              </span>
              {selectedLead.phone && (
                <span className="text-muted-foreground">{selectedLead.phone}</span>
              )}
            </div>
          ) : null}

          <div>
            <label htmlFor="followup-title" className="text-xs font-medium text-foreground">Title *</label>
            <Input
              id="followup-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Walk through final pricing proposal"
              className="mt-1 h-9 text-xs"
              required
            />
          </div>

          <div className={assignableUsers.length > 0 ? "grid grid-cols-1 sm:grid-cols-3 gap-2.5" : "grid grid-cols-1 sm:grid-cols-2 gap-2.5"}>
            <div>
              <label htmlFor="followup-type" className="text-xs font-medium text-foreground">Channel Type</label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="followup-type" className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FOLLOWUP_TYPES.map((t) => (
                    <SelectItem key={t} value={t} className="text-xs">
                      {TYPE_META[t]?.label || t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="followup-priority" className="text-xs font-medium text-foreground">Priority</label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger id="followup-priority" className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_META).map(([key, meta]) => (
                    <SelectItem key={key} value={key} className="text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                        {meta.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {assignableUsers.length > 0 && (
              <div>
                <label htmlFor="followup-assignee" className="text-xs font-medium text-foreground">Assignee</label>
                <Select value={assignedUserId || "__SELF__"} onValueChange={(v) => setAssignedUserId(v === "__SELF__" ? "" : v)}>
                  <SelectTrigger id="followup-assignee" className="mt-1 h-9 text-xs">
                    <SelectValue placeholder={isEditing ? "Keep current" : "Me (Default)"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__SELF__" className="text-xs">
                      {isEditing ? "Current owner" : "Me (Default)"}
                    </SelectItem>
                    {!hasAssigneeInList && editingItem?.userId && (
                      <SelectItem value={editingItem.userId} className="text-xs">
                        {editingItem.userName || "Assigned owner"}
                      </SelectItem>
                    )}
                    {assignableUsers.map((u) => (
                      <SelectItem key={u.id} value={u.id} className="text-xs">
                        {u.fullName || `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Date, Time & Quick Presets */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label htmlFor="followup-date" className="text-xs font-medium text-foreground">Due Date & Time *</label>
              <div className="flex flex-wrap gap-1">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="rounded border border-border bg-muted/40 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Input id="followup-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 text-xs" required />
              <Input id="followup-time" aria-label="Due Time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-9 text-xs" required />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="followup-location" className="text-xs font-medium text-foreground">Location / Meeting Link</label>
              <Input
                id="followup-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Zoom link, office, or site address"
                className="mt-1 h-9 text-xs"
              />
            </div>

            <div>
              <label htmlFor="followup-offset" className="text-xs font-medium text-foreground inline-flex items-center gap-1">
                <BellRing className="h-3 w-3 text-primary" /> Advance Alert
              </label>
              <Select value={String(offsetMinutes)} onValueChange={(v) => setOffsetMinutes(Number(v))}>
                <SelectTrigger id="followup-offset" className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!hasOffsetInOptions && (
                    <SelectItem value={String(offsetMinutes)} className="text-xs">
                      {offsetMinutes} min before
                    </SelectItem>
                  )}
                  {REMINDER_OFFSET_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={String(opt.value)} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Notification channels */}
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-muted/20 p-2.5">
            <span className="text-[11px] font-semibold text-foreground block">Alert Channels</span>
            <div className="flex flex-wrap gap-3">
              {CHANNEL_OPTIONS.map((ch) => (
                <label key={ch.value} className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <Checkbox
                    checked={channels.includes(ch.value)}
                    onCheckedChange={() => toggleChannel(ch.value)}
                  />
                  <span>{ch.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Recurrence */}
          <div className="space-y-2 rounded-lg border border-border/70 bg-muted/20 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-foreground inline-flex items-center gap-1.5">
                <Repeat className="h-3.5 w-3.5 text-primary" /> Recurrence
              </span>
              <Select
                value={repeatType}
                onValueChange={(v) => {
                  setRepeatType(v);
                  if (v === "NONE") {
                    setRepeatCount("");
                    setRepeatUntilDate("");
                  }
                }}
              >
                <SelectTrigger id="followup-repeat-type" aria-label="Recurrence" className="h-7 w-44 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPEAT_OPTIONS.map((r) => (
                    <SelectItem key={r.value} value={r.value} className="text-xs">
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {repeatType !== "NONE" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {repeatType === "CUSTOM" && (
                  <div>
                    <label className="text-[11px] text-muted-foreground">Every N days</label>
                    <Input
                      type="number"
                      min={1}
                      max={365}
                      value={repeatIntervalDays}
                      onChange={(e) => setRepeatIntervalDays(e.target.value)}
                      className="mt-0.5 h-8 text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="text-[11px] text-muted-foreground">Max repeats (optional)</label>
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    placeholder="Unlimited"
                    value={repeatCount}
                    onChange={(e) => setRepeatCount(e.target.value)}
                    className="mt-0.5 h-8 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground">End date (optional)</label>
                  <Input
                    type="date"
                    value={repeatUntilDate}
                    onChange={(e) => setRepeatUntilDate(e.target.value)}
                    className="mt-0.5 h-8 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Auto-complete on WhatsApp reply */}
          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <Checkbox
              checked={autoCompleteOnReply}
              onCheckedChange={(val) => setAutoCompleteOnReply(Boolean(val))}
            />
            <span>Auto-complete this follow-up if the lead replies on WhatsApp</span>
          </label>

          {/* Description / Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-medium text-foreground">Agenda / Context</label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Talking points or background..."
                className="mt-1 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground">Notes</label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Quick instructions..."
                className="mt-1 text-xs"
              />
            </div>
          </div>

          {/* Checklist Builder (creation time) */}
          {!isEditing && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Initial Checklist (optional)</label>
              <div className="flex gap-1.5">
                <Input
                  value={checklistInput}
                  onChange={(e) => setChecklistInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addChecklistDraft();
                    }
                  }}
                  placeholder="Add subtask step and press Enter..."
                  className="h-8 text-xs"
                />
                <Button type="button" size="sm" variant="outline" onClick={addChecklistDraft} className="h-8 px-2.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
              {checklistItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {checklistItems.map((item, idx) => (
                    <Badge key={`${item}-${idx}`} variant="secondary" className="gap-1 text-[11px] font-normal">
                      <span>{item}</span>
                      <button
                        type="button"
                        onClick={() => setChecklistItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${item}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}

          </div>

          <DialogFooter className="px-5 py-3 border-t border-border/60 bg-muted/20 shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : isEditing ? "Save Changes" : "Schedule Follow-up"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
