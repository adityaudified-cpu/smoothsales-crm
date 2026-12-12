import {
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  CalendarClock,
  CheckSquare,
} from "lucide-react";

export const FOLLOWUP_TYPES = [
  "CALL",
  "WHATSAPP",
  "EMAIL",
  "SITE_VISIT",
  "FOLLOW_UP",
  "OTHER",
];

export const TYPE_META = {
  CALL: {
    label: "Call",
    icon: Phone,
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  },
  WHATSAPP: {
    label: "WhatsApp",
    icon: MessageCircle,
    badgeClass: "bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/20",
  },
  EMAIL: {
    label: "Email",
    icon: Mail,
    badgeClass: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20",
  },
  SITE_VISIT: {
    label: "Site Visit",
    icon: MapPin,
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  },
  FOLLOW_UP: {
    label: "Follow-up",
    icon: CalendarClock,
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
  },
  OTHER: {
    label: "Task",
    icon: CheckSquare,
    badgeClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  },
};

export const PRIORITY_META = {
  URGENT: {
    label: "Urgent",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 font-bold",
    dotClass: "bg-rose-500",
  },
  HIGH: {
    label: "High",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 font-semibold",
    dotClass: "bg-amber-500",
  },
  NORMAL: {
    label: "Normal",
    badgeClass: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
    dotClass: "bg-sky-500",
  },
  LOW: {
    label: "Low",
    badgeClass: "bg-muted text-muted-foreground border-border",
    dotClass: "bg-muted-foreground",
  },
};

export const REPEAT_OPTIONS = [
  { value: "NONE", label: "Does not repeat" },
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "BIWEEKLY", label: "Every 2 weeks" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "YEARLY", label: "Yearly" },
  { value: "CUSTOM", label: "Custom interval (days)" },
];

export const REMINDER_OFFSET_OPTIONS = [
  { value: 0, label: "At due time" },
  { value: 5, label: "5 min before" },
  { value: 10, label: "10 min before" },
  { value: 15, label: "15 min before" },
  { value: 30, label: "30 min before" },
  { value: 60, label: "1 hour before" },
  { value: 120, label: "2 hours before" },
  { value: 1440, label: "1 day before" },
];

export const CHANNEL_OPTIONS = [
  { value: "IN_APP", label: "In-App & WebSocket" },
  { value: "PUSH", label: "Mobile Push" },
  { value: "EMAIL", label: "Email Alert" },
  { value: "WHATSAPP", label: "WhatsApp Alert" },
];

export function formatLocalDateInput(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatLocalTimeInput(value) {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "10:00";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function getQuickPresets() {
  const now = new Date();
  const tomorrow10 = new Date(now);
  tomorrow10.setDate(tomorrow10.getDate() + 1);
  tomorrow10.setHours(10, 0, 0, 0);

  const nextMon10 = new Date(now);
  const daysToMon = (8 - nextMon10.getDay()) % 7 || 7;
  nextMon10.setDate(nextMon10.getDate() + daysToMon);
  nextMon10.setHours(10, 0, 0, 0);

  return [
    { label: "+15 min", minutes: 15, date: new Date(now.getTime() + 15 * 60_000) },
    { label: "+1 hour", minutes: 60, date: new Date(now.getTime() + 60 * 60_000) },
    { label: "+3 hours", minutes: 180, date: new Date(now.getTime() + 180 * 60_000) },
    { label: "Tomorrow 10 AM", minutes: null, date: tomorrow10 },
    { label: "Next Mon 10 AM", minutes: null, date: nextMon10 },
  ];
}

export function extractApiError(err, fallback = "Operation failed") {
  if (!err) return fallback;
  const fieldErrors = err?.errors || err?.data?.errors;
  if (fieldErrors && typeof fieldErrors === "object") {
    const first = Object.values(fieldErrors)[0];
    if (first) return String(first);
  }
  return err?.message || err?.data?.message || fallback;
}
