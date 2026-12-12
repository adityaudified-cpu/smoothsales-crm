import { apiBlob, apiRequest } from "./client";

export const reportsApi = {
  // range: "7d" | "30d" | "90d"
  funnel: (range, { signal } = {}) => apiRequest("/reports/summary/funnel", { query: { range }, signal }),
  agents: (range, { signal } = {}) => apiRequest("/reports/summary/agents", { query: { range }, signal }),
  activity: (range, { signal } = {}) => apiRequest("/reports/summary/campaigns", { query: { range }, signal }),

  /**
   * Builds a CSV on the server and downloads it. type: CALL | CUSTOMER | TEAM;
   * range: "7d" | "30d" | "90d". Only the caller (or an admin) can fetch it back.
   */
  async exportCsv({ type, range, name }) {
    const report = await apiRequest("/reports/generate", {
      method: "POST",
      body: { name, type, range: { "7d": "7days", "30d": "30days", "90d": "90days" }[range] || "30days" },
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
