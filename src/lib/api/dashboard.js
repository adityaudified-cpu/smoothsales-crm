import { apiRequest } from "./client";

export const dashboardApi = {
  // GET /dashboard/overview — role-scoped KPIs, 14-day lead trend, leads by stage and source
  overview: ({ signal } = {}) => apiRequest("/dashboard/overview", { signal }),

  // GET /dashboard/activities — latest 20 workspace events
  activities: ({ signal } = {}) => apiRequest("/dashboard/activities", { signal }),
};
