import { apiRequest } from "./client";

export const followupsApi = {
  list: ({
    bucket = "all",
    scope = "team",
    type = "ALL",
    priority = "",
    assignedUserId = "",
    customerId = "",
    from = "",
    to = "",
    search = "",
    page = 0,
    size = 25,
    signal,
  } = {}) =>
    apiRequest("/followups", {
      query: {
        bucket,
        scope,
        type,
        ...(priority ? { priority } : {}),
        ...(assignedUserId ? { assignedUserId } : {}),
        ...(customerId ? { customerId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(search ? { search } : {}),
        page,
        size,
      },
      signal,
    }),

  get: (id) => apiRequest(`/followups/${id}`),

  create: (body) => apiRequest("/followups", { method: "POST", body }),

  update: (id, body) => apiRequest(`/followups/${id}`, { method: "PUT", body }),

  reschedule: (id, { dueAt, notes }) =>
    apiRequest(`/followups/${id}/reschedule`, { method: "PATCH", body: { dueAt, notes } }),

  snooze: (id, { minutes, snoozedUntil, reason } = {}) =>
    apiRequest(`/followups/${id}/snooze`, {
      method: "PATCH",
      body: {
        ...(minutes != null ? { minutes } : {}),
        ...(snoozedUntil ? { snoozedUntil } : {}),
        ...(reason ? { reason } : {}),
      },
    }),

  reassign: (id, { assignedUserId, reason } = {}) =>
    apiRequest(`/followups/${id}/reassign`, {
      method: "POST",
      body: { assignedUserId, ...(reason ? { reason } : {}) },
    }),

  complete: (id, payload) => {
    const body =
      typeof payload === "string"
        ? { notes: payload }
        : payload && typeof payload === "object"
        ? payload
        : {};
    return apiRequest(`/followups/${id}/complete`, { method: "PATCH", body });
  },

  cancel: (id) => apiRequest(`/followups/${id}`, { method: "DELETE" }),

  cancelOpenForCustomer: (customerId, reason) =>
    apiRequest(`/followups/customer/${customerId}/open`, {
      method: "DELETE",
      query: reason ? { reason } : {},
    }),

  bulk: (body) => apiRequest("/followups/bulk", { method: "POST", body }),

  getChecklist: (id) => apiRequest(`/followups/${id}/checklist`),

  addChecklistItem: (id, label) =>
    apiRequest(`/followups/${id}/checklist`, { method: "POST", body: { label } }),

  toggleChecklistItem: (id, itemId) =>
    apiRequest(`/followups/${id}/checklist/${itemId}/toggle`, { method: "PATCH" }),

  removeChecklistItem: (id, itemId) =>
    apiRequest(`/followups/${id}/checklist/${itemId}`, { method: "DELETE" }),

  getComments: (id) => apiRequest(`/followups/${id}/comments`),

  addComment: (id, body) =>
    apiRequest(`/followups/${id}/comments`, { method: "POST", body: { body } }),
};
