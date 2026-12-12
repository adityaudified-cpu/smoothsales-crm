// Leads / Customers endpoints of the SmoothSales backend. One function per endpoint.
import { apiBlob, apiRequest, unwrapPage } from "./client";

export const customersApi = {
  // GET /customers — role-scoped list (Spring pageable: page, size, sort="createdAt,desc")
  list: async ({ page = 0, size = 500, sort = "createdAt,desc" } = {}) => unwrapPage(await apiRequest("/customers", { query: { page, size, sort } })),
  // GET /customers/leads — campaign / Meta leads hub with filters
  listLeadsHub: async (filters = {}) => unwrapPage(await apiRequest("/customers/leads", { query: filters })),
  stats: () => apiRequest("/customers/leads/stats"),
  filterOptions: () => apiRequest("/customers/leads/filter-options"),
  search: async (q, { page = 0, size = 20 } = {}) => unwrapPage(await apiRequest("/customers/search", { query: { q, page, size } })),
  // POST /customers/filter — CustomerFilterRequest body
  filter: async (filter, { page = 0, size = 50 } = {}) => unwrapPage(await apiRequest("/customers/filter", { method: "POST", body: filter, query: { page, size } })),
  get: (id) => apiRequest(`/customers/${id}`),
  create: (customerRequest) => apiRequest("/customers", { method: "POST", body: customerRequest }),
  update: (id, customerRequest) => apiRequest(`/customers/${id}`, { method: "PUT", body: customerRequest }),
  patch: (id, customerPatch) => apiRequest(`/customers/${id}`, { method: "PATCH", body: customerPatch }),
  remove: (id) => apiRequest(`/customers/${id}`, { method: "DELETE" }),
  assign: (id, staffId) => apiRequest(`/customers/${id}/assign/${staffId}`, { method: "PATCH" }),
  bulkAssignSelected: (customerIds, staffId) => apiRequest("/customers/bulk-assign-selected", { method: "POST", body: { customerIds, staffId } }),
  // → { succeeded, failed: [{ id, reason }] }. At most 1000 ids per call.
  bulkDelete: (customerIds) => apiRequest("/customers/bulk-delete", { method: "POST", body: { customerIds } }),
  bulkUpdate: (customerIds, patch) => apiRequest("/customers/bulk-update", { method: "POST", body: { customerIds, patch } }),
  bulkReassign:(fromStaffId, toStaffId) => apiRequest("/customers/bulk-assign", { method: "POST", body: { fromStaffId, toStaffId } }),
  shuffleToLead: (body) => apiRequest("/customers/shuffle-to-lead", { method: "POST", body }),
  // POST /customers/import (multipart) → BulkImportResult { totalRows, imported, skipped, failed, errors }
  importFile: (file, { userId, status } = {}) => {
    const form = new FormData();
    form.append("file", file);
    return apiRequest("/customers/import", { method: "POST", body: form, query: { userId, status } });
  },
  updateConsent: (id, consent) => apiRequest(`/customers/${id}/consent`, { method: "PATCH", body: consent }),
  timeline: async (id, { page = 0, size = 30 } = {}) => unwrapPage(await apiRequest(`/customers/${id}/timeline`, { query: { page, size } })),
  addNote: (id, content) => apiRequest(`/customers/${id}/notes`, { method: "POST", body: { content } }),
  attributions: (id) => apiRequest(`/customers/${id}/attributions`),
};

export const callsApi = {
  telephonyStatus: () => apiRequest("/calls/telephony-status"),
  initiate: (customerId, callerId = null) =>
    apiRequest("/calls/initiate", { method: "POST", query: { customerId, ...(callerId ? { callerId } : {}) } }),
  forCustomer: (customerId) => apiRequest(`/calls/customer/${customerId}`),
  // POST /calls/personal — SIM call logged by the rep: { customerId, durationSeconds, callType, notes }
  logPersonal: (body) => apiRequest("/calls/personal", { method: "POST", body }),
  // POST /calls/disposition — { callId, outcome, stageUpdate, notes, followUpDate, createReminder }
  disposition: (body) => apiRequest("/calls/disposition", { method: "POST", body }),
  // POST /calls/log-outcome — atomic Web/SIM call outcome + deal + follow-up + form payload
  logOutcome: (body) => apiRequest("/calls/log-outcome", { method: "POST", body }),
  // GET /call-outcomes/config — tenant outcomes + custom form schemas
  getOutcomeConfigs: () => apiRequest("/call-outcomes/config"),
  // PUT /call-outcomes/config/{outcomeCode}/form — persist custom form schema for an outcome
  saveOutcomeForm: (outcomeCode, body) =>
    apiRequest(`/call-outcomes/config/${encodeURIComponent(outcomeCode)}/form`, { method: "PUT", body }),
  pendingDisposition: () => apiRequest("/calls/pending-disposition"),
};

export const remindersApi = {
  // { customerId, title, description, notes, dueAt, type, priority, location, reminderOffsetMinutes, reminderChannels, repeatType, repeatIntervalDays, repeatUntil, repeatCount, checklistItems, assignedUserId }
  create: (body) => apiRequest("/reminders", { method: "POST", body }),
  mine: () => apiRequest("/reminders/my"),
  forCustomer: async (customerId, { page = 0, size = 50 } = {}) =>
    unwrapPage(await apiRequest(`/reminders/customer/${customerId}`, { query: { page, size } })),
  complete: (id, body) =>
    apiRequest(`/followups/${id}/complete`, { method: "PATCH", body: body || {} }),
  reschedule: (id, { dueAt, notes }) =>
    apiRequest(`/followups/${id}/reschedule`, { method: "PATCH", body: { dueAt, notes } }),
  snooze: (id, body) =>
    apiRequest(`/followups/${id}/snooze`, { method: "PATCH", body: body || { minutes: 30 } }),
  remove: (id) => apiRequest(`/reminders/${id}`, { method: "DELETE" }),
};

export const documentsApi = {
  /** Newest documents (up to 500) on leads the user can see. */
  list: () => apiRequest("/documents"),
  forCustomer: (customerId) => apiRequest(`/documents/customer/${customerId}`),
  /** Attach a file (≤ 10 MB) to a lead → DocumentResponse. */
  upload: (customerId, file, { category, description } = {}) => {
    const form = new FormData();
    form.append("file", file);
    if (category) form.append("category", category);
    if (description) form.append("description", description);
    return apiRequest(`/documents/customer/${customerId}/upload`, { method: "POST", body: form });
  },
  /** The file as a Blob (caller makes and revokes object URLs). */
  content: (id, { signal } = {}) => apiBlob(`/documents/${id}/content`, { signal }),
  remove: (id) => apiRequest(`/documents/${id}`, { method: "DELETE" }),
  // DocumentRequest: { customerId, fileName, fileType, fileSizeBytes, storageKey, description, category }
  create: (body) => apiRequest("/documents", { method: "POST", body }),
};

export const usersApi = {
  assignable: () => apiRequest("/users/assignable"),
  team: () => apiRequest("/users/team"),
};
