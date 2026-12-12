import React from "react";
import { DashboardOverviewClient } from "@/components/dashboard/dashboard-overview-client";

export const metadata = {
  title: "Dashboard — SmoothSales.ai",
  description: "Sales velocity, follow-up SLA health, lead ingestion, and activity overview",
};

export default function TenantDashboardPage() {
  return <DashboardOverviewClient />;
}
