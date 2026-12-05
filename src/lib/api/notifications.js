import { apiRequest, unwrapPage } from "./client";

export const notificationsApi = {
  // GET /notifications — the signed-in user's notifications, newest first (Spring Page)
  list: ({ page = 0, size = 30 } = {}) =>
    apiRequest("/notifications", { query: { page, size } }).then(unwrapPage),

  // PATCH /notifications/{id}/read
  markRead: (id) => apiRequest(`/notifications/${id}/read`, { method: "PATCH" }),

  // POST /notifications/mark-all-read
  markAllRead: () => apiRequest("/notifications/mark-all-read", { method: "POST" }),
};
