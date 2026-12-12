"use client";

import React, { useState } from "react";
import { AlarmClock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatLocalDateInput, formatLocalTimeInput, getQuickPresets } from "./followup-constants";

export function SnoozeMenu({
  onSnooze,
  disabled = false,
  compact = false,
  align = "end",
}) {
  const [open, setOpen] = useState(false);
  const [customDate, setCustomDate] = useState(() => formatLocalDateInput(new Date(Date.now() + 86_400_000)));
  const [customTime, setCustomTime] = useState("10:00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const presets = getQuickPresets();

  const triggerPreset = async (preset) => {
    setBusy(true);
    try {
      const ok = await onSnooze(
        preset.minutes != null
          ? { minutes: preset.minutes, reason: reason.trim() || undefined }
          : { snoozedUntil: preset.date.toISOString(), reason: reason.trim() || undefined }
      );
      if (ok !== false) {
        setReason("");
        setOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const submitCustom = async (e) => {
    e.preventDefault();
    if (!customDate || !customTime) return;
    const target = new Date(`${customDate}T${customTime}:00`);
    if (Number.isNaN(target.getTime())) {
      toast.error("Please select a valid date and time");
      return;
    }
    if (target.getTime() <= Date.now()) {
      toast.error("Snooze time must be in the future");
      return;
    }
    setBusy(true);
    try {
      const ok = await onSnooze({
        snoozedUntil: target.toISOString(),
        reason: reason.trim() || undefined,
      });
      if (ok !== false) {
        setReason("");
        setOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const resetOnOpen = (next) => {
    if (next) {
      const tomorrow = new Date(Date.now() + 86_400_000);
      setCustomDate(formatLocalDateInput(tomorrow));
      setCustomTime(formatLocalTimeInput(tomorrow));
    }
    setOpen(next);
  };

  return (
    <Popover open={open} onOpenChange={resetOnOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || busy}
          className={compact ? "h-7 px-2 text-[11px] gap-1" : "h-8 px-2.5 text-xs gap-1.5"}
          aria-label="Snooze follow-up"
        >
          <AlarmClock className="h-3.5 w-3.5" />
          {!compact && <span>Snooze</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-[min(320px,calc(100vw-1rem))] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-foreground">Snooze Follow-up</span>
          <span className="text-[10px] text-muted-foreground">Resets alerts</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => triggerPreset(preset)}
              className="h-7 justify-start text-[11px] font-medium"
            >
              {preset.label}
            </Button>
          ))}
        </div>

        <form onSubmit={submitCustom} className="space-y-2 border-t border-border pt-2">
          <p className="text-[11px] font-medium text-muted-foreground">Or pick custom date & time</p>
          <div className="grid grid-cols-2 gap-1.5">
            <Input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="h-8 text-xs"
              required
            />
            <Input
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="h-8 text-xs"
              required
            />
          </div>
          <Input
            placeholder="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" disabled={busy} className="h-7 w-full text-xs">
            {busy ? "Snoozing..." : "Apply Custom Snooze"}
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
