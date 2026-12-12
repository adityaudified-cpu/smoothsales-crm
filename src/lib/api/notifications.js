import { apiRequest, unwrapPage } from "./client";

export const notificationsApi = {
  list: async ({ page = 0, size = 30 } = {}) =>
    unwrapPage(await apiRequest("/notifications", { query: { page, size } })),
  unreadCount: () => apiRequest("/notifications/unread-count"),
  markRead: (id) => apiRequest(`/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => apiRequest("/notifications/mark-all-read", { method: "POST" }),
  getPreferences: () => apiRequest("/notifications/preferences"),
  updatePreferences: (dto) =>
    apiRequest("/notifications/preferences", { method: "PUT", body: dto }),
  sendTest: () => apiRequest("/notifications/test", { method: "POST" }),
};
