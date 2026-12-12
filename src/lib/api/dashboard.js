import { apiRequest } from "./client";

export const dashboardApi = {
  overview: ({ range = "7d", scope = "team", signal } = {}) =>
    apiRequest("/dashboard/overview", { query: { range, scope }, signal }),
  kpis: ({ range = "today", scope = "team", signal } = {}) =>
    apiRequest("/dashboard/kpis", { query: { range, scope }, signal }),
  activities: ({ scope = "team", category = "ALL", limit = 20, signal } = {}) =>
    apiRequest("/dashboard/activities", { query: { scope, category, limit }, signal }),
  agentPresence: ({ scope = "team", signal } = {}) =>
    apiRequest("/dashboard/agents/presence", { query: { scope }, signal }),
  activeCampaigns: ({ signal } = {}) =>
    apiRequest("/dashboard/campaigns/active", { signal }),
  search: (q, { limit = 8, signal } = {}) =>
    apiRequest("/dashboard/search", { query: { q, limit }, signal }),
};
