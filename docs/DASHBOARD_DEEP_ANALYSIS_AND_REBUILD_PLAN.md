# Dashboard Deep Analysis & Production-Grade Rebuild Plan

## Current State Analysis

### What Exists (dashboard-overview-client.jsx)
The dashboard already has a solid multi-band layout with:
- Band 1: 4 StatCards (KPI ribbon)
- Band 2: NextCallReadyCard + AttentionQueuesStrip
- Band 3: ChartPanel + PipelineFunnelCard
- Band 4: TatViolationsWidget + CallOutcomesCard
- Band 5: TeamLeaderboardCard + DealWatchlistCard
- Band 6: CampaignsMonitorCard + RecentActivityCard

### Unused / Dead Components
- `dashboard-view.jsx` — OLD dashboard, completely replaced by `dashboard-overview-client.jsx`. **DEAD CODE.**
- `chart-panel.jsx` — Used ✅
- `stat-card.jsx` — Used ✅
- All others — Used ✅

### Issues Found

1. **`dashboard-view.jsx` is dead code** — page.js imports `DashboardOverviewClient`, not `DashboardView`. This file adds ~300 lines of dead weight.

2. **No Top/Bottom Performer Card** — Missing. Zoho, Salesmax, Tele CRM all have this. Shows who's crushing it and who needs coaching.

3. **RecentActivityCard "View All" button** — Links to `/notifications` (wrong). Should link to `/activities` with proper context.

4. **Activities page lacks staff/office/advanced multi-select filters** — Only has scope (team/my), type, priority. Missing: staff filter, date range, office/team filter.

5. **TeamLeaderboardCard shows max 6 reps** — No way to see full team. No top/bottom split.

6. **No conversion rate trend** — Missing a key SaaS CRM metric.

7. **AttentionQueuesStrip footer links** — `UserPlus` links to `/leads/distributions`, `MapPin` links to `/activities?bucket=today` — these are correct.

8. **CampaignsMonitorCard** — Links to `/telephony` which doesn't exist in routes. Should link to `/whatsapp/campaigns`.

9. **DealWatchlistCard** — Footer links to `/forecasting` which doesn't exist. Should link to `/deals`.

10. **Activities page** — Missing staff filter, office/team filter, date range filter, advanced multi-select.

## What Top CRMs Have (Zoho, Tele CRM, Salesmax, Runo)

### Zoho CRM Dashboard
- Top Performers widget (calls made, deals won, revenue)
- Bottom Performers / Needs Attention widget
- Activity Timeline with "View All" → full activity log
- Conversion funnel with stage-by-stage drop-off %
- Goal vs Actual tracker per rep

### Tele CRM Dashboard
- Agent-wise call stats (calls/day, connect rate, talk time)
- Top caller of the day badge
- Missed follow-up alerts
- Real-time agent status board

### Salesmax Dashboard
- Power Dialer queue (already have ✅)
- Attention queues (already have ✅)
- Top/Bottom performer split table
- Lead source ROI chart

### Runo CRM Dashboard
- Daily target vs achievement
- Team leaderboard with rank badges
- Overdue follow-up count per agent

## Changes Required

### 1. Remove Dead Code
- Delete `dashboard-view.jsx` (unused, replaced)

### 2. New Component: `PerformersCard`
- Top 3 performers (by calls, connect rate, won value)
- Bottom 3 performers (needs coaching)
- Tabs: Today / This Week / This Month
- Data from existing `leaderboard` array in overview API

### 3. Fix `RecentActivityCard`
- "View All" button → `/activities` (not `/notifications`)
- Add proper activity count badge

### 4. Fix `CampaignsMonitorCard`
- Footer "Call Campaigns" → `/whatsapp/campaigns` (not `/telephony`)

### 5. Fix `DealWatchlistCard`
- Footer "Revenue Forecast" → `/deals` (not `/forecasting`)

### 6. Upgrade Activities Page Filters
- Add: Staff/User multi-select filter
- Add: Team/Office filter
- Add: Date range picker (from/to)
- Add: Assigned user filter
- Keep existing: bucket, scope, type, priority, search

### 7. Dashboard Layout Optimization
- Add PerformersCard in Band 5 (replace or extend TeamLeaderboard section)
- Ensure all "View All" links go to correct pages
