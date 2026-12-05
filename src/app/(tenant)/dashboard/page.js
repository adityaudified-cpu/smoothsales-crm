import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata = {
  title: "Dashboard — SmoothSales.ai",
  description: "Follow-ups due, new leads, pipeline and today's activity",
};

export default function TenantDashboardPage() {
  return <DashboardView />;
}
