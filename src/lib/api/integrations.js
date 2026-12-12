import { apiRequest } from "./client";

/**
 * Third-party Integrations API client
 * Interacts with backend /integrations and /webhooks endpoints
 */

/** What the backend offers: kind, availability and the credential fields of each integration. */
export async function getIntegrationCatalog() {
  return apiRequest("/integrations/catalog");
}

export async function listIntegrations() {
  return apiRequest("/integrations");
}

export async function getIntegration(key) {
  return apiRequest(`/integrations/${key}`);
}

export async function saveIntegration(key, data) {
  return apiRequest(`/integrations/${key}`, {
    method: "PUT",
    body: data,
  });
}

export async function deleteIntegration(key) {
  return apiRequest(`/integrations/${key}`, {
    method: "DELETE",
  });
}

export async function testIntegration(key, payload = null) {
  return apiRequest(`/integrations/${key}/test`, {
    method: "POST",
    ...(payload ? { body: payload } : {}),
  });
}

export async function rotateWebhookKey(key) {
  return apiRequest(`/integrations/${key}/rotate-webhook-key`, {
    method: "POST",
  });
}

export async function simulateLead(source, payload) {
  return apiRequest("/integrations/simulate", {
    method: "POST",
    body: { source, payload },
  });
}

export async function testLead(key, payload) {
  return apiRequest(`/integrations/${key}/test-lead`, {
    method: "POST",
    body: payload,
  });
}

export async function listWebhookAudit(source = null) {
  return apiRequest("/integrations/audit/webhooks", {
    query: source ? { source } : undefined,
  });
}

export async function reprocessWebhook(id) {
  return apiRequest(`/integrations/audit/webhooks/${id}/reprocess`, {
    method: "POST",
  });
}

/** Conversions reported to Meta (destination META) and Google Ads (GOOGLE). */
export const conversionsApi = {
  list: (destination, { status, page = 0, size = 25 } = {}) =>
    apiRequest(`/integrations/conversions/${destination}/events`, { query: { ...(status ? { status } : {}), page, size } }),
  retry: (id) => apiRequest(`/integrations/conversions/events/${id}/retry`, { method: "POST" }),
  /** Everything reported for one lead, plus what its current stage would send to META / GOOGLE. */
  forLead: (customerId) => apiRequest(`/integrations/conversions/lead/${customerId}`),
  /** Report the lead's current stage now; resolves with the platform's outcome. */
  sendNow: (customerId, destination) =>
    apiRequest(`/integrations/conversions/lead/${customerId}/send`, { method: "POST", query: { destination } }),
};

/**
 * Website form capture: one script per website detects every form; each form is mapped to
 * lead fields and switched on separately.
 */
const WC = "/integrations/website-capture";
export const websiteCaptureApi = {
  listSites: (platform) => apiRequest(`${WC}/sites`, { query: platform ? { platform } : undefined }),
  getSite: (id) => apiRequest(`${WC}/sites/${id}`),
  createSite: (body) => apiRequest(`${WC}/sites`, { method: "POST", body }),
  updateSite: (id, body) => apiRequest(`${WC}/sites/${id}`, { method: "PUT", body }),
  deleteSite: (id) => apiRequest(`${WC}/sites/${id}`, { method: "DELETE" }),
  checkSite: (id) => apiRequest(`${WC}/sites/${id}/check`, { method: "POST" }),
  listForms: (siteId) => apiRequest(`${WC}/sites/${siteId}/forms`),
  getForm: (id) => apiRequest(`${WC}/forms/${id}`),
  updateForm: (id, body) => apiRequest(`${WC}/forms/${id}`, { method: "PUT", body }),
  deleteForm: (id) => apiRequest(`${WC}/forms/${id}`, { method: "DELETE" }),
  importWaiting: (id) => apiRequest(`${WC}/forms/${id}/import`, { method: "POST" }),
  listSubmissions: (formId, { page = 0, size = 25 } = {}) => apiRequest(`${WC}/forms/${formId}/submissions`, { query: { page, size } }),
  retrySubmission: (id) => apiRequest(`${WC}/submissions/${id}/retry`, { method: "POST" }),
};

/** Returns the public backend API origin (never a relative path or frontend domain). */
export function getPublicApiOrigin() {
  const publicUrl = process.env.NEXT_PUBLIC_PUBLIC_API_URL?.trim();
  if (publicUrl && /^https?:\/\//i.test(publicUrl)) {
    return publicUrl.replace(/\/$/, "").replace(/\/api$/, "");
  }
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/\/$/, "").replace(/\/api$/, "");
  }
  return "https://api.udified.com";
}

/** Google sign-in for the Data Manager API. */
export const googleOAuthApi = {
  start: (redirectUri) => apiRequest("/integrations/google_oci/oauth/start", { method: "POST", body: { redirectUri } }),
  complete: (code, state) => apiRequest("/integrations/google_oci/oauth/complete", { method: "POST", body: { code, state } }),
  disconnect: () => apiRequest("/integrations/google_oci/oauth", { method: "DELETE" }),
};

/** Google Meet OAuth 2.0, Calendar picker, and 1-click meeting link generator. */
export const googleMeetApi = {
  startOAuth: (redirectUri) => apiRequest("/integrations/google_meet/oauth/start", { method: "POST", body: { redirectUri } }),
  completeOAuth: (code, state) => apiRequest("/integrations/google_meet/oauth/complete", { method: "POST", body: { code, state } }),
  disconnectOAuth: () => apiRequest("/integrations/google_meet/oauth", { method: "DELETE" }),
  capabilities: () => apiRequest("/integrations/google_meet/capabilities"),
  listCalendars: () => apiRequest("/integrations/google_meet/calendars"),
  listEvents: (calendarId, maxResults = 8) =>
    apiRequest("/integrations/google_meet/events", { query: { ...(calendarId ? { calendarId } : {}), maxResults } }),
  createMeeting: (body) => apiRequest("/integrations/google_meet/meetings", { method: "POST", body }),
};

/** Calendly PAT verification, webhook subscriptions, and optional Google Calendar OAuth sync. */
export const calendlyApi = {
  verifyToken: () => apiRequest("/integrations/calendly/verify-token", { method: "POST" }),
  listSubscriptions: () => apiRequest("/integrations/calendly/subscriptions"),
  createSubscription: (scope, webhookUrl) =>
    apiRequest("/integrations/calendly/subscriptions", {
      method: "POST",
      body: { scope, ...(webhookUrl ? { webhookUrl } : {}) },
    }),
  startGoogleOAuth: (redirectUri) => apiRequest("/integrations/calendly/google/oauth/start", { method: "POST", body: { redirectUri } }),
  completeGoogleOAuth: (code, state) => apiRequest("/integrations/calendly/google/oauth/complete", { method: "POST", body: { code, state } }),
  disconnectGoogleOAuth: () => apiRequest("/integrations/calendly/google/oauth", { method: "DELETE" }),
  googleCapabilities: () => apiRequest("/integrations/calendly/google/capabilities"),
  listGoogleCalendars: () => apiRequest("/integrations/calendly/google/calendars"),
  listGoogleEvents: (calendarId, maxResults = 8) =>
    apiRequest("/integrations/calendly/google/events", { query: { ...(calendarId ? { calendarId } : {}), maxResults } }),
};

/** Exotel cloud telephony monitoring. */
export const exotelApi = {
  recentCalls: (size = 10) => apiRequest("/integrations/exotel/recent-calls", { query: { size } }),
};
/**
 * Unified object export for components using integrationsApi namespace
 */
export const integrationsApi = {
  getAll: listIntegrations,
  list: listIntegrations,
  getByKey: getIntegration,
  get: getIntegration,
  save: saveIntegration,
  delete: deleteIntegration,
  test: testIntegration,
  rotateWebhookKey,
  simulateLead,
  testLead,
  listAudit: listWebhookAudit,
  reprocessWebhook,
};

/**
 * Meta Lead Ads Admin API (Page & Form Asset Explorer)
 */
export const metaAdminApi = {
  listPages: () => apiRequest("/admin/meta/pages"),
  syncPages: () => apiRequest("/admin/meta/pages/sync", { method: "POST" }),
  syncPagesFromGraph: () => apiRequest("/admin/meta/pages/sync", { method: "POST" }),
  subscribePage: (pageId) => {
    if (!pageId || pageId === "[object Object]") {
      return Promise.reject(new Error("Invalid Facebook Page ID"));
    }
    return apiRequest(`/admin/meta/pages/${encodeURIComponent(pageId)}/subscribe`, { method: "POST" });
  },
  deletePage: (pageId) => {
    if (!pageId) return Promise.reject(new Error("Facebook Page ID required"));
    return apiRequest(`/admin/meta/pages/${encodeURIComponent(pageId)}`, { method: "DELETE" });
  },
  togglePageActive: (pageId, active) => {
    if (!pageId || pageId === "[object Object]") {
      return Promise.reject(new Error("Invalid Facebook Page ID"));
    }
    return apiRequest(`/admin/meta/pages/${encodeURIComponent(pageId)}/toggle-active?active=${active}`, { method: "PUT" });
  },
  listForms: (pageId) => {
    if (!pageId || pageId === "[object Object]") {
      return Promise.reject(new Error("Invalid Facebook Page ID"));
    }
    return apiRequest(`/admin/meta/pages/${encodeURIComponent(pageId)}/forms`);
  },
  toggleFormActive: (pageId, formId, active) => {
    if (!pageId || pageId === "[object Object]") {
      return Promise.reject(new Error("Invalid Facebook Page ID"));
    }
    return apiRequest(`/admin/meta/pages/${encodeURIComponent(pageId)}/forms/${encodeURIComponent(formId)}/toggle-active?active=${active}`, { method: "PUT" });
  },
  getDiagnostics: () => apiRequest("/admin/meta/diagnostics"),
  triggerBackfill: (pageId, since) => {
    const params = new URLSearchParams();
    if (pageId && pageId !== "[object Object]") params.append("pageId", pageId);
    if (since) params.append("since", since);
    return apiRequest(`/admin/meta/backfill?${params.toString()}`, { method: "POST" });
  },
  listAdAccounts: () => apiRequest("/admin/meta/ad-accounts"),
  deleteAdAccount: (adAccountId) => {
    if (!adAccountId) return Promise.reject(new Error("Ad Account ID required"));
    return apiRequest(`/admin/meta/ad-accounts/${encodeURIComponent(adAccountId)}`, { method: "DELETE" });
  },
  toggleAdAccountActive: (adAccountId, active) => {
    if (!adAccountId || adAccountId === "[object Object]") {
      return Promise.reject(new Error("Invalid Ad Account ID"));
    }
    return apiRequest(`/admin/meta/ad-accounts/${encodeURIComponent(adAccountId)}/toggle-active?active=${active}`, { method: "PUT" });
  },
  addAdAccount: (adAccountIdOrObj, name) => {
    let id = adAccountIdOrObj;
    let n = name;
    if (adAccountIdOrObj && typeof adAccountIdOrObj === "object") {
      id = adAccountIdOrObj.adAccountId || adAccountIdOrObj.id;
      n = adAccountIdOrObj.name || name;
    }
    if (!id || typeof id !== "string" || id.trim() === "[object Object]") {
      return Promise.reject(new Error("Please enter a valid numeric Meta Ad Account ID"));
    }
    const params = new URLSearchParams();
    params.append("adAccountId", id.trim());
    if (n) params.append("name", n.trim());
    return apiRequest(`/admin/meta/ad-accounts?${params.toString()}`, { method: "POST" });
  },
  addPageManual: (pageIdOrObj, pageName) => {
    let id = pageIdOrObj;
    let name = pageName;
    if (pageIdOrObj && typeof pageIdOrObj === "object") {
      id = pageIdOrObj.pageId || pageIdOrObj.id;
      name = pageIdOrObj.pageName || pageIdOrObj.name || pageName;
    }
    if (!id || typeof id !== "string" || id.trim() === "[object Object]") {
      return Promise.reject(new Error("Please enter a valid numeric Facebook Page ID"));
    }
    const params = new URLSearchParams();
    params.append("pageId", id.trim());
    if (name) params.append("pageName", name.trim());
    return apiRequest(`/admin/meta/pages/manual?${params.toString()}`, { method: "POST" });
  },
  requeueEvents: (status, since) => {
    const params = new URLSearchParams();
    if (status) params.append("status", status);
    if (since) params.append("since", since);
    return apiRequest(`/admin/meta/events/requeue?${params.toString()}`, { method: "POST" });
  },
};
