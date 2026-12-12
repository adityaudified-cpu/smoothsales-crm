export const SYSTEM_ROLE_NAMES = [
  "ADMIN",
  "BRANCH_HEAD",
  "MANAGER",
  "TEAM_LEADER",
  "AGENT",
  "VIEWER",
  "SUPER_ADMIN",
];

export function isSystemRole(role) {
  if (!role) return false;
  if (typeof role === "object") {
    if (role.systemRole === true) return true;
    const norm = String(role.name || "").toUpperCase().replace("ROLE_", "");
    return SYSTEM_ROLE_NAMES.includes(norm);
  }
  const norm = String(role).toUpperCase().replace("ROLE_", "");
  return SYSTEM_ROLE_NAMES.includes(norm);
}

export function formatPermLabel(perm = "") {
  return String(perm)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const VISIBILITY_SCOPES = [
  {
    value: "ALL",
    label: "All Workspace Leads",
    description: "Unrestricted visibility across all leads, deals, and users in this workspace.",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  },
  {
    value: "HIERARCHY",
    label: "Reporting Hierarchy",
    description: "Sees own leads plus direct and indirect subordinates up to max hierarchy depth.",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    value: "TEAM",
    label: "Assigned Team(s)",
    description: "Sees leads belonging to members of the teams this user belongs to.",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800",
  },
  {
    value: "OWN",
    label: "Own Assigned Only",
    description: "Strictly limited to leads and activities directly assigned to this user.",
    badgeClass: "bg-secondary text-secondary-foreground border-border",
  },
];

export const REASSIGNMENT_SCOPES = [
  {
    value: "ANY_USER",
    label: "Any Workspace User",
    description: "Can transfer leads to any active rep or team across the workspace.",
  },
  {
    value: "ASSIGNED_TEAMS",
    label: "Managed Teams & Subordinates",
    description: "Can reassign leads within managed teams or reporting hierarchy.",
  },
  {
    value: "OWN_TEAM",
    label: "Own Team Only",
    description: "Can reassign leads only among members of the same team.",
  },
  {
    value: "NONE",
    label: "Cannot Reassign",
    description: "Lead ownership is locked; manual reassignment is disabled.",
  },
];

export const RISK_BADGES = {
  LOW:    "bg-secondary text-secondary-foreground border-border",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  HIGH:   "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
};

export function getVisibilityMeta(scope = "HIERARCHY") {
  return VISIBILITY_SCOPES.find((s) => s.value === scope) || VISIBILITY_SCOPES[1];
}

export function getReassignmentMeta(scope = "OWN_TEAM") {
  return REASSIGNMENT_SCOPES.find((s) => s.value === scope) || REASSIGNMENT_SCOPES[2];
}

export function groupCatalogByModule(catalog = []) {
  const groups = new Map();
  catalog.forEach((item) => {
    const groupName = item.group || "General";
    if (!groups.has(groupName)) groups.set(groupName, []);
    groups.get(groupName).push(item);
  });
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
}

export const ROLE_PRESETS = [
  {
    id: "read_only",
    label: "Read-Only Analyst",
    visibilityScope: "HIERARCHY",
    reassignmentScope: "NONE",
    keys: ["DASHBOARD_VIEW", "CUSTOMERS_VIEW", "LEADS_VIEW", "DEALS_VIEW", "CALLS_VIEW", "REPORTS_VIEW", "REMINDERS_VIEW", "DOCUMENTS_VIEW"],
  },
  {
    id: "inside_sales",
    label: "Inside Sales Rep",
    visibilityScope: "OWN",
    reassignmentScope: "NONE",
    keys: ["DASHBOARD_VIEW", "CUSTOMERS_VIEW", "LEADS_VIEW", "LEADS_CREATE", "LEADS_EDIT", "DEALS_VIEW", "DEALS_CREATE", "DEALS_EDIT", "CALLS_VIEW", "CALLS_MANAGE", "WHATSAPP_VIEW", "WHATSAPP_SEND", "REMINDERS_VIEW", "REMINDERS_MANAGE", "DOCUMENTS_VIEW"],
  },
  {
    id: "floor_supervisor",
    label: "Floor Team Lead",
    visibilityScope: "TEAM",
    reassignmentScope: "OWN_TEAM",
    keys: ["DASHBOARD_VIEW", "MONITORING_VIEW", "CUSTOMERS_VIEW", "CUSTOMERS_CREATE", "CUSTOMERS_EDIT", "LEADS_VIEW", "LEADS_CREATE", "LEADS_EDIT", "LEADS_ASSIGN", "DEALS_VIEW", "DEALS_CREATE", "DEALS_EDIT", "CAMPAIGNS_VIEW", "CAMPAIGNS_CREATE", "CALLS_VIEW", "CALLS_MANAGE", "WHATSAPP_VIEW", "WHATSAPP_SEND", "REMINDERS_VIEW", "REMINDERS_MANAGE", "DOCUMENTS_VIEW", "REPORTS_VIEW", "TEAMS_VIEW", "USERS_VIEW"],
  },
];
