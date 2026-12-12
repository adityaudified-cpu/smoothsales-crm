export const ROLE_DISPLAY_LABELS = {
  ADMIN: "Admin",
  BRANCH_HEAD: "Branch Head",
  MANAGER: "Branch Head",
  TEAM_LEADER: "Team Leader",
  AGENT: "Sales Agent",
  VIEWER: "Viewer",
};

export function getRoleDisplayLabel(role = "") {
  const normalized = String(role || "").toUpperCase().replace("ROLE_", "");
  return ROLE_DISPLAY_LABELS[normalized] || normalized.replace(/_/g, " ");
}

export function resolveUserPrimaryRole(user) {
  if (!user) return "";
  if (user.role) return String(user.role).trim();
  if (user.rolesList?.length && user.rolesList[0]?.name) {
    return String(user.rolesList[0].name).trim();
  }
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return String(user.roles[0]).trim();
  }
  if (typeof user.roles === "string" && user.roles.trim()) {
    return user.roles.split(",")[0].trim();
  }
  return "";
}

export function getInitials(name = "") {
  return (
    String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U"
  );
}

export function getRoleBadgeClass(role = "", color = "") {
  const c = String(color || "").toLowerCase();
  if (c === "indigo" || c === "purple") return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800";
  if (c === "emerald") return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
  if (c === "amber") return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
  if (c === "sky") return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800";
  if (c === "rose") return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";

  const r = String(role || "").toLowerCase();
  if (r.includes("admin")) return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800";
  if (r.includes("manager") || r.includes("branch")) return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
  if (r.includes("leader")) return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
  if (r.includes("viewer")) return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800";
  return "bg-secondary text-secondary-foreground border-border";
}

export const PRESENCE_META = {
  ONLINE:  { label: "Online",  dotClass: "bg-emerald-500", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" },
  ON_CALL: { label: "On Call", dotClass: "bg-sky-500",     badgeClass: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800" },
  BUSY:    { label: "Busy",    dotClass: "bg-rose-500",    badgeClass: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800" },
  BREAK:   { label: "Break",   dotClass: "bg-amber-500",   badgeClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800" },
  OFFLINE: { label: "Offline", dotClass: "bg-slate-400",   badgeClass: "bg-muted text-muted-foreground border-border" },
};

export const TEAM_COLOR_OPTIONS = [
  { value: "indigo",  label: "Royal Blue", dot: "bg-indigo-500",  pill: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800" },
  { value: "emerald", label: "Emerald",    dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" },
  { value: "amber",   label: "Amber",      dot: "bg-amber-500",   pill: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800" },
  { value: "sky",     label: "Cyan",       dot: "bg-sky-500",     pill: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800" },
  { value: "rose",    label: "Rose",       dot: "bg-rose-500",    pill: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800" },
  { value: "slate",   label: "Slate",      dot: "bg-slate-500",   pill: "bg-secondary text-secondary-foreground border-border" },
];

export function getTeamColorOption(color = "indigo") {
  return TEAM_COLOR_OPTIONS.find((c) => c.value === color) || TEAM_COLOR_OPTIONS[0];
}

export function formatRelativeTime(iso) {
  if (!iso) return "Never";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString();
}
