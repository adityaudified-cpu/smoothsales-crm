import { apiBlob, apiRequest, unwrapPage } from "./client";

export const reportsApi = {
  // Deep role-scoped multi-facet analytics endpoint
  analytics: (filters = {}, { signal } = {}) =>
    apiRequest("/reports/analytics", { method: "POST", body: filters, signal }),

  // Legacy summary endpoints preserved for backward compatibility
  funnel: (range, { signal } = {}) => apiRequest("/reports/summary/funnel", { query: { range }, signal }),
  agents: (range, { signal } = {}) => apiRequest("/reports/summary/agents", { query: { range }, signal }),
  activity: (range, { signal } = {}) => apiRequest("/reports/summary/campaigns", { query: { range }, signal }),

  // Generated report history & server CSV downloads
  list: async ({ page = 0, size = 25, signal } = {}) =>
    unwrapPage(await apiRequest("/reports", { query: { page, size }, signal })),

  async download(id, filename = "report.csv") {
    const blob = await apiBlob(`/reports/${id}/download`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename.replace(/[^a-z0-9._-]+/gi, "_");
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async exportCsv({ type, range, name }) {
    const rangeMap = { "1d": "today", today: "today", "7d": "7days", "30d": "30days", "90d": "90days" };
    const report = await apiRequest("/reports/generate", {
      method: "POST",
      body: { name, type, range: rangeMap[range] || "30days" },
    });
    const blob = await apiBlob(`/reports/${report.id}/download`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name.replace(/[^a-z0-9._-]+/gi, "_")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
