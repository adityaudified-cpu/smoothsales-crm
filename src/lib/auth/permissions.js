/**
 * SmoothSales CRM — Dynamic RBAC
 * Permission-based routing and access control.
 * Works for ALL roles (system + custom) based on user.permissions[] from backend auth.
 * Falls back to static role-name matrix for demo/offline mode.
 */

export const ROLES = {
  ADMIN: "ADMIN",
  MANAGER: "BRANCH_HEAD",
  TEAM_LEADER: "TEAM_LEADER",
  SALES_USER: "AGENT",
  VIEWER: "VIEWER",
  SUPER_ADMIN: "SUPER_ADMIN",
  PARTNER: "PARTNER",
};

export const ROLE_LABELS = {
  ADMIN: "Admin",
  BRANCH_HEAD: "Branch Head",
  TEAM_LEADER: "Team Leader",
  AGENT: "Sales Agent",
  VIEWER: "Viewer",
  SUPER_ADMIN: "Super Admin",
  PARTNER: "Partner",
};

export function getRoleLabel(role = "") {
  const r = role.toUpperCase().replace("ROLE_", "");
  return ROLE_LABELS[r] || r.replace(/_/g, " ");
}

export function normalizeRole(role = "") {
  const r = role.toUpperCase().replace("ROLE_", "");
  if (r === "ADMIN") return ROLES.ADMIN;
  if (r === "BRANCH_HEAD" || r === "MANAGER") return ROLES.MANAGER;
  if (r === "TEAM_LEADER") return ROLES.TEAM_LEADER;
  if (r === "AGENT" || r === "SALES_USER") return ROLES.SALES_USER;
  if (r === "VIEWER") return ROLES.VIEWER;
  return r || ROLES.SALES_USER;
}

export const PERMISSION_ROUTE_MAP = {
  DASHBOARD_VIEW:   ["/dashboard"],
  MONITORING_VIEW:  ["/distribution-rules", "/forecasting"],

  CUSTOMERS_VIEW:   [
    "/leads", "/leads/active", "/leads/worked", "/leads/customers",
    "/leads/businesses", "/leads/documents", "/leads/segments",
    "/leads/uploads", "/leads/distributions", "/contacts",
  ],
  LEADS_VIEW:       [
    "/leads", "/leads/active", "/leads/worked", "/leads/customers",
    "/leads/businesses", "/leads/documents", "/leads/segments",
    "/leads/uploads", "/leads/distributions",
  ],
  LEADS_ASSIGN:     ["/distribution-rules"],

  CUSTOMERS_EDIT:   ["/deals", "/pipelines"],
  DEALS_VIEW:       ["/deals", "/pipelines"],

  CALLS_VIEW:       ["/activities", "/activity-log", "/telephony"],
  CALLS_MANAGE:     ["/activities", "/activity-log", "/telephony"],

  WHATSAPP_VIEW:    [
    "/whatsapp", "/whatsapp/chat", "/whatsapp/connect",
    "/whatsapp/campaigns", "/whatsapp/templates", "/whatsapp/settings",
    "/whatsapp/ai-agent", "/whatsapp/automation",
  ],

  REPORTS_VIEW:     ["/reports", "/reports/caller-scorecard"],

  USERS_VIEW:       ["/settings/access", "/teams"],
  TEAMS_VIEW:       ["/settings/access", "/teams"],
  ROLES_VIEW:       ["/settings/access", "/permissions"],
  AUDIT_VIEW:       ["/settings/access", "/activity-log"],

  SETTINGS_VIEW:    [
    "/settings", "/settings/branding", "/settings/domain", "/settings/custom-fields",
  ],
  SETTINGS_EDIT:    ["/billing", "/settings/access"],

  _AUTHENTICATED:   [
    "/notifications", "/profile", "/channels", "/integrations",
    "/partners", "/partner-onboarding", "/commission-ledger",
  ],
};

const ROLE_ROUTE_FALLBACK = {
  [ROLES.ADMIN]: [
    "/dashboard", "/leads", "/contacts", "/deals", "/activities", "/activity-log", "/telephony", "/forecasting",
    "/pipelines", "/distribution-rules", "/settings/access", "/teams", "/permissions", "/channels",
    "/partners", "/partner-onboarding", "/commission-ledger", "/integrations",
    "/reports", "/whatsapp", "/notifications", "/profile", "/settings", "/settings/branding",
    "/settings/domain", "/settings/custom-fields", "/billing",
  ],
  [ROLES.MANAGER]: [
    "/dashboard", "/leads", "/contacts", "/deals", "/activities", "/activity-log", "/telephony", "/forecasting",
    "/pipelines", "/distribution-rules", "/settings/access", "/teams", "/channels", "/partners",
    "/reports", "/whatsapp", "/notifications", "/profile", "/settings", "/settings/branding",
    "/settings/domain", "/settings/custom-fields",
  ],
  [ROLES.TEAM_LEADER]: [
    "/dashboard", "/leads", "/contacts", "/deals", "/activities", "/activity-log", "/telephony", "/pipelines",
    "/settings/access", "/teams", "/reports", "/whatsapp", "/notifications", "/profile", "/settings",
  ],
  [ROLES.SALES_USER]: [
    "/dashboard", "/leads", "/contacts", "/deals", "/activities", "/activity-log", "/telephony",
    "/whatsapp", "/notifications", "/profile", "/settings",
  ],
  [ROLES.VIEWER]: [
    "/dashboard", "/leads", "/contacts", "/activities", "/activity-log", "/reports", "/notifications", "/profile",
  ],
  [ROLES.SUPER_ADMIN]: ["/admin"],
  [ROLES.PARTNER]: ["/portal"],
};

const ROLE_ACTION_FALLBACK = {
  [ROLES.ADMIN]: {
    leads: ["view", "create", "edit", "delete", "reassign", "export"],
    deals: ["view", "create", "edit", "delete", "export"],
    rules: ["view", "create", "edit", "delete"],
    teams: ["view", "create", "edit", "delete"],
    teams_group: ["view", "create", "edit", "delete"],
    permissions: ["view", "create", "edit", "delete"],
    audit: ["view"],
    channels: ["view", "create", "edit", "delete"],
    settings: ["view", "edit"],
  },
  [ROLES.MANAGER]: {
    leads: ["view", "create", "edit", "reassign", "export"],
    deals: ["view", "create", "edit", "export"],
    rules: ["view", "create", "edit"],
    teams: ["view", "create", "edit"],
    teams_group: ["view", "create", "edit"],
    permissions: ["view"],
    audit: ["view"],
    channels: ["view"],
    settings: ["view"],
  },
  [ROLES.TEAM_LEADER]: {
    leads: ["view", "create", "edit", "reassign"],
    deals: ["view", "create", "edit"],
    rules: ["view"],
    teams: ["view"],
    teams_group: ["view"],
    permissions: [],
    audit: [],
    channels: [],
    settings: ["view"],
  },
  [ROLES.SALES_USER]: {
    leads: ["view", "create", "edit"],
    deals: ["view", "create", "edit"],
    rules: [],
    teams: [],
    teams_group: [],
    permissions: [],
    audit: [],
    channels: [],
    settings: ["view"],
  },
  [ROLES.VIEWER]: {
    leads: ["view"],
    deals: ["view"],
    rules: [],
    teams: [],
    teams_group: [],
    permissions: [],
    audit: [],
    channels: [],
    settings: [],
  },
};

const PERMISSION_ACTION_MAP = {
  LEADS_VIEW:        { leads: "view" },
  LEADS_CREATE:      { leads: "create" },
  LEADS_EDIT:        { leads: "edit" },
  LEADS_DELETE:      { leads: "delete" },
  LEADS_ASSIGN:      { leads: "reassign" },
  LEADS_IMPORT:      { leads: "export" },
  LEADS_EXPORT:      { leads: "export" },
  CUSTOMERS_VIEW:    { leads: "view", deals: "view" },
  CUSTOMERS_CREATE:  { leads: "create" },
  CUSTOMERS_EDIT:    { leads: "edit", deals: "edit" },
  CUSTOMERS_DELETE:  { leads: "delete" },
  DEALS_VIEW:        { deals: "view" },
  DEALS_CREATE:      { deals: "create" },
  DEALS_EDIT:        { deals: "edit" },
  DEALS_DELETE:      { deals: "delete" },
  TEAMS_VIEW:        { teams_group: "view" },
  TEAMS_CREATE:      { teams_group: "create" },
  TEAMS_EDIT:        { teams_group: "edit" },
  TEAMS_DELETE:      { teams_group: "delete" },
  USERS_VIEW:        { teams: "view" },
  USERS_CREATE:      { teams: "create" },
  USERS_EDIT:        { teams: "edit" },
  USERS_DELETE:      { teams: "delete" },
  ROLES_VIEW:        { permissions: "view" },
  ROLES_CREATE:      { permissions: "create" },
  ROLES_EDIT:        { permissions: "edit" },
  ROLES_DELETE:      { permissions: "delete" },
  AUDIT_VIEW:        { audit: "view" },
  SETTINGS_VIEW:     { settings: "view" },
  SETTINGS_EDIT:     { settings: "edit" },
};

function resolveUserRole(user) {
  if (!user) return "";
  const raw =
    user.role ||
    (Array.isArray(user.roles)
      ? user.roles[0]
      : typeof user.roles === "string"
      ? user.roles.split(",")[0]
      : "");
  return normalizeRole(raw || "");
}

function hasWildcardAccess(user) {
  if (!user) return false;
  if (resolveUserRole(user) === ROLES.ADMIN) return true;
  return (
    Array.isArray(user.permissions) &&
    (user.permissions.includes("*") || user.permissions.includes("ALL"))
  );
}

export function hasPermission(user, permission) {
  if (!user) return false;
  if (!permission) return true;

  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    if (
      user.permissions.includes(permission) ||
      hasWildcardAccess(user)
    ) {
      return true;
    }
    return false;
  }

  const role = resolveUserRole(user);
  const fallbackRoutes = ROLE_ROUTE_FALLBACK[role] || [];
  const permRoutes = PERMISSION_ROUTE_MAP[permission] || [];
  return permRoutes.some((r) => fallbackRoutes.some((fr) => r === fr || r.startsWith(fr + "/")));
}

export function hasAnyPermission(user, permissions = []) {
  if (!user) return false;
  if (!Array.isArray(permissions) || permissions.length === 0) return true;
  return permissions.some((p) => hasPermission(user, p));
}

function routeMatches(route, pathname) {
  if (!pathname) return false;
  if (pathname === route) return true;
  if (route === "/settings") return false;
  return pathname.startsWith(route + "/");
}

export function hasRouteAccess(user, pathname) {
  if (!user) return false;

  const alwaysAllowed = PERMISSION_ROUTE_MAP._AUTHENTICATED || [];
  if (alwaysAllowed.some((r) => routeMatches(r, pathname))) {
    return true;
  }

  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    if (hasWildcardAccess(user)) {
      return true;
    }
    for (const [perm, routes] of Object.entries(PERMISSION_ROUTE_MAP)) {
      if (perm === "_AUTHENTICATED") continue;
      if (!user.permissions.includes(perm)) continue;
      if (routes.some((r) => routeMatches(r, pathname))) {
        return true;
      }
    }
    return false;
  }

  const role = resolveUserRole(user);
  const allowedRoutes = ROLE_ROUTE_FALLBACK[role] || [];
  return allowedRoutes.some((route) => routeMatches(route, pathname));
}

export function can(user, action, resource) {
  if (!user) return false;

  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    if (hasWildcardAccess(user)) {
      return true;
    }
    for (const [perm, mapping] of Object.entries(PERMISSION_ACTION_MAP)) {
      if (!user.permissions.includes(perm)) continue;
      if (mapping[resource] === action) return true;
    }
    return false;
  }

  const role = resolveUserRole(user);
  const resourceRules = ROLE_ACTION_FALLBACK[role]?.[resource];
  if (!resourceRules) return false;
  return resourceRules.includes(action) || resourceRules.includes("*");
}

export function getAccessibleRoutes(user) {
  if (!user) return [];

  const routes = new Set(PERMISSION_ROUTE_MAP._AUTHENTICATED || []);

  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    const isWildcard = hasWildcardAccess(user);
    for (const [perm, permRoutes] of Object.entries(PERMISSION_ROUTE_MAP)) {
      if (perm === "_AUTHENTICATED") continue;
      if (isWildcard || user.permissions.includes(perm)) {
        permRoutes.forEach((r) => routes.add(r));
      }
    }
  } else {
    const role = resolveUserRole(user);
    (ROLE_ROUTE_FALLBACK[role] || []).forEach((r) => routes.add(r));
  }

  return Array.from(routes);
}

export const ROLE_ROUTE_PERMISSIONS = ROLE_ROUTE_FALLBACK;
export const ROLE_ACTION_PERMISSIONS = ROLE_ACTION_FALLBACK;
