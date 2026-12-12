import { apiBlob, apiRequest, unwrapPage } from "./client";

export const usersApi = {
  // GET /users — paginated, role/scope-aware, deep-filtered
  list: ({
    page = 0,
    size = 50,
    sort,
    q,
    role,
    teamId,
    status,
    active,
    pendingInvite,
    twoFactorEnabled,
    reportsToId,
    unassignedManager,
  } = {}) =>
    apiRequest("/users", {
      query: {
        page,
        size,
        sort,
        q,
        role,
        teamId,
        status,
        active,
        pendingInvite,
        twoFactorEnabled,
        reportsToId,
        unassignedManager,
      },
    }).then(unwrapPage),

  // GET /users/stats
  stats: () => apiRequest("/users/stats"),

  // GET /users/export -> CSV Blob
  exportCsv: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") params.set(k, v);
    });
    const qs = params.toString();
    return apiBlob(`/users/export${qs ? `?${qs}` : ""}`);
  },

  // GET /users/team — all active team members
  team: () => apiRequest("/users/team"),

  // GET /users/assignable
  assignable: () => apiRequest("/users/assignable"),

  // GET /users/{id}
  get: (id) => apiRequest(`/users/${id}`),

  // GET /users/{id}/activity
  activity: (id, { page = 0, size = 20 } = {}) =>
    apiRequest(`/users/${id}/activity`, { query: { page, size } }).then(unwrapPage),

  // POST /users — direct create with password
  create: (body) => apiRequest("/users", { method: "POST", body }),

  // POST /users/invite — invite via email
  invite: (body) => apiRequest("/users/invite", { method: "POST", body }),

  // POST /users/{id}/resend-invite
  resendInvite: (id) => apiRequest(`/users/${id}/resend-invite`, { method: "POST" }),

  // POST /users/{id}/reset-password
  resetPassword: (id, body = {}) =>
    apiRequest(`/users/${id}/reset-password`, { method: "POST", body }),

  // PUT /users/{id}
  update: (id, body) => apiRequest(`/users/${id}`, { method: "PUT", body }),

  // PATCH /users/{id}/status?active=true|false
  setStatus: (id, active) =>
    apiRequest(`/users/${id}/status`, { method: "PATCH", query: { active } }),

  // PATCH /users/{id}/2fa?enabled=true|false
  set2fa: (id, enabled) =>
    apiRequest(`/users/${id}/2fa`, { method: "PATCH", query: { enabled } }),

  // POST /users/bulk
  bulk: (body) => apiRequest("/users/bulk", { method: "POST", body }),

  // DELETE /users/{id}?reassignToId=...
  remove: (id, reassignToId) =>
    apiRequest(`/users/${id}`, {
      method: "DELETE",
      query: reassignToId ? { reassignToId } : undefined,
    }),
};

export const teamsApi = {
  // GET /teams
  list: ({ q, active, department, managerId } = {}) =>
    apiRequest("/teams", { query: { q, active, department, managerId } }),

  // GET /teams/{id}
  get: (id) => apiRequest(`/teams/${id}`),

  // POST /teams
  create: (body) => apiRequest("/teams", { method: "POST", body }),

  // PUT /teams/{id}
  update: (id, body) => apiRequest(`/teams/${id}`, { method: "PUT", body }),

  // PATCH /teams/{id}/members
  updateMembers: (id, body) =>
    apiRequest(`/teams/${id}/members`, { method: "PATCH", body }),

  // PATCH /teams/{id}/status?active=true|false
  setStatus: (id, active) =>
    apiRequest(`/teams/${id}/status`, { method: "PATCH", query: { active } }),

  // DELETE /teams/{id}
  remove: (id) => apiRequest(`/teams/${id}`, { method: "DELETE" }),
};

export const rolesApi = {
  // GET /roles
  list: () => apiRequest("/roles"),

  // GET /roles/permissions
  permissionsCatalog: () => apiRequest("/roles/permissions"),

  // GET /roles/{id}
  get: (id) => apiRequest(`/roles/${id}`),

  // POST /roles
  create: (body) => apiRequest("/roles", { method: "POST", body }),

  // POST /roles/{id}/clone
  clone: (id, body) => apiRequest(`/roles/${id}/clone`, { method: "POST", body }),

  // PUT /roles/{id}
  update: (id, body) => apiRequest(`/roles/${id}`, { method: "PUT", body }),

  // GET /roles/{id}/members
  members: (id) => apiRequest(`/roles/${id}/members`),

  // PUT /roles/{id}/members
  assignMembers: (id, body) =>
    apiRequest(`/roles/${id}/members`, { method: "PUT", body }),

  // DELETE /roles/{id}?fallbackRoleId=...
  remove: (id, fallbackRoleId) =>
    apiRequest(`/roles/${id}`, {
      method: "DELETE",
      query: fallbackRoleId ? { fallbackRoleId } : undefined,
    }),
};

export const rbacAuditApi = {
  // GET /audit/rbac
  list: ({ targetType, action, actorId, targetId, q, from, to, page = 0, size = 25 } = {}) =>
    apiRequest("/audit/rbac", {
      query: { targetType, action, actorId, targetId, q, from, to, page, size },
    }).then(unwrapPage),
};

export const settingsApi = {
  // GET /settings/hierarchy — { hierarchyMode: "FLAT" | "HIERARCHICAL" }
  getHierarchy: () => apiRequest("/settings/hierarchy"),

  // PUT /settings/hierarchy — { hierarchyMode: "FLAT" | "HIERARCHICAL" }
  setHierarchy: (hierarchyMode) =>
    apiRequest("/settings/hierarchy", { method: "PUT", body: { hierarchyMode } }),

  // GET /settings/tenant — full tenant settings
  getTenant: () => apiRequest("/settings/tenant"),

  // PUT /settings/tenant
  updateTenant: (body) => apiRequest("/settings/tenant", { method: "PUT", body }),

  // GET /settings/2fa/status
  get2faStatus: () => apiRequest("/settings/2fa/status"),

  // POST /settings/roles/2fa
  enforceRoles2fa: (roleMap) =>
    apiRequest("/settings/roles/2fa", { method: "POST", body: roleMap }),
};
