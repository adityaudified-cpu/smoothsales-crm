# SmoothSales CRM: production audit and cleanup (4 Dec 2026)

Scope: every page in the sidebar, every page reachable by URL, and the backend endpoints behind them.
Backup before any removal: git tag `backup/pre-production-audit-2026-12-04` on both repos
(frontend `03ca47b`, backend `2857c5c`). Anything deleted below can be restored from that tag.

## 1. What was wrong

### P0: blocks a paying customer, or leaks data

| # | Finding | Status |
|---|---|---|
| A1 | Loading a row by id (`findById`, lazy proxies) skipped the workspace filter. Any endpoint taking an id could return another company's lead, deal, call, report and so on. Only ConversionEvent and GoogleAds repositories were patched. | **Fixed for all entities**: `tenant/TenantLoadGuard` rejects a row from another workspace as "not found" |
| A2 | Signup page never called the backend. It only navigated to `/welcome`, so no company could create a workspace. | **Fixed**: signup calls `POST /auth/register` and lands on the dashboard |
| A3 | Dashboard was 100% fake ("Jaipur Interiors", hardcoded numbers, fake TAT breaches, a gamified trial widget, a setup checklist with pre-ticked steps). | **Rebuilt** on new `GET /dashboard/overview` |
| A4 | Call recordings (`/calls/recordings/{file}`) were served to any logged-in user of any workspace, with no path normalisation. | **Fixed**: only files linked to a call in the caller's workspace are served |
| A5 | Generated report CSVs (lead PII) could be downloaded by any user who had the id. | **Fixed**: only the requester or an admin |
| A6 | Found in the end-to-end test: every `POST /auth/register` failed with HTTP 500. The global email check (`COUNT(*) > 0` in native SQL) returns a number on MySQL/MariaDB, and Spring cannot cast it to a boolean. | **Fixed**: count in SQL, compare in Java. Signup verified in the browser, landing on the dashboard |

### P1: broken or misleading

| # | Finding | Status |
|---|---|---|
| B1 | Reports page ran on mock data. | **Rebuilt**: funnel, daily WhatsApp/call chart, sortable agent scorecard, CSV export |
| B2 | Report connect rate looked for call status `CONNECTED`, which does not exist (`COMPLETED` does), so it was always 0%. | Fixed |
| B3 | Funnel's last step looked for stage `CLOSED_WON` (real: `BOOKED`), always 0. "Total leads" was only the NEW stage. | Fixed: cumulative funnel over real stages |
| B4 | Agent summary called *assigned* leads "conversions", ignored role scope, and dropped agents with no calls. | Fixed: assigned / worked / booked / conversion %, scoped to the caller's team |
| B5 | Notifications page showed 8 hardcoded alerts although `/notifications` exists. | **Rebuilt** on the API (paging, mark read, mark all read) |
| B6 | Settings › General saved nothing ("Apex Enterprises", dead Save button). | **Rebuilt** on `/settings/tenant` with validation (time zone, currency, company name) and the auto-assign switch |
| B7 | WhatsApp "Settings & Anti-Ban" stored delays, daily limits, working hours and a blacklist in the browser only. The server enforced none of it. | **Rebuilt**: real auto-lead settings (workspace and per QR number), number health, and the limits the server actually enforces |
| B8 | `POST /settings/storage/cleanup` replied "completed" and did nothing. | Removed |
| B9 | Session was never re-checked: role or permission changes and deactivated users kept working until a new login. | Fixed: `/auth/me` on load; 401/403 signs out |
| B10 | Refresh token was sent in the URL query string (shows up in access logs). | Fixed: sent in the body |
| B11 | Customers page: "Add", "Edit" and "Remove" said "coming soon", and "Export" showed a success toast without a file. | Fixed: CSV export, edit opens profile, remove calls the API |
| B12 | Distributions page showed a "0.8s SLA" badge and "3 rules live" that were invented. | Removed |
| B13 | Top bar always said "SmoothSales Workspace": the login response's workspace name was dropped. The signup panel advertised partner commissions, which the product does not have. | Fixed |

### Removed (fake or orphaned, no backend behind them)

- Both onboarding wizards (`/welcome`, `/setup/*` and `/onboarding/*`). They were duplicates, linked into each other, used mock data and saved nothing.
- Orphan pages reachable only by URL: Billing, Channels, Commission ledger, Contacts, Partners, Partner onboarding, Pipelines, Telephony.
- Sidebar pages with no backend: Forecasting, Distribution Rules, WhatsApp AI Agent, WhatsApp Automation, Caller scorecard (replaced by the scorecard in Reports).
- Settings › Branding, Custom fields and Custom domain. Their saves were a `setTimeout` plus a success toast.
- All 29 `lib/mock-data` files and 24 components that only those pages used.

## 2. New and changed API

| Endpoint | Purpose |
|---|---|
| `GET /dashboard/overview` | Role-scoped KPIs (new today vs yesterday, overdue / due-today follow-ups, untouched new leads, unassigned, calls and connect rate, WhatsApp sent, open pipeline value, won this month), 14-day lead trend, leads by stage, leads by source, workspace time zone and currency |
| `GET /reports/summary/agents` | Now role-scoped, with talk time, worked, booked and conversion rate |
| `GET /reports/summary/funnel` | Cumulative funnel plus lost/junk |
| `PUT /settings/tenant` | Validates input; accepts `autoAssignLeads` |
| `GET/PUT /whatsapp/settings` | Also returns `qrPacing` (min/max gap, daily limit) |
| `POST /reports/generate` | Accepts `90days` |

## 3. Still open (next work, in priority order)

1. **WhatsApp opt-out (STOP) handling**: there is no keyword opt-out on inbound messages. This is needed for DLT/Meta policy compliance.
2. **Lead distribution rules on the server**: rep capacity, rotation and the audit log on Distributions are still kept in the browser. Assignment rules (round robin by source, team, or capacity) need a table and an engine.
3. **Custom fields**: `customers.custom_fields_json` exists, but there is no field-definition table, no UI and no filter support.
4. **Billing and plans**: there is no subscription, trial-expiry or seat-limit enforcement. This is required before charging customers.
5. **Follow-up and reminder lists load every row** (`ReminderService.getFollowups`), and the leads table pulls all pages to the browser. Both need server-side paging before large tenants arrive.
6. **`/uploads/**` is public**: WhatsApp media relies on unguessable UUID file names. Move it to signed short-lived URLs.
7. **Recent activity feed is workspace-wide** for every role. Scope it like the KPIs.
8. **Report generation** runs inside the request (self-invoked `@Async`), and download still has a `Thread.sleep` fallback.
9. **Leads › Uploads history** is browser-only.
10. **Mixed collations in migrations**: 17 migrations pin `utf8mb4_general_ci` and 3 pin `utf8mb4_unicode_ci`. On a database created with a different default, V38 fails with "Illegal mix of collations". Pin one collation in a new migration before the next fresh install.
11. **Test and lint gaps**: 8 tests in `MetaWebhookApiIntegrationTest` fail on `main` before and after this work. The frontend has no `eslint.config`, so `eslint` cannot run (`next build` is the only check).

## 4. SaaS features worth adding (what competitors ship)

| Feature | Why | Seen in |
|---|---|---|
| Workflow automation (trigger → condition → action: assign, WhatsApp template, task, stage change) | Replaces the removed fake Automation page with a real engine | TeleCRM, Zoho, HubSpot |
| AI assistant (call/chat summary, next-best action, auto-reply on WhatsApp with handoff) | Replaces the removed AI Agent page | Salesmate, Zoho Zia |
| Click-to-call with auto call logging and recordings (Exotel/Smartflo are already wired) | Telecaller productivity | TeleCRM |
| Lead scoring (source, engagement, recency) | Prioritise the call queue | HubSpot, Zoho |
| SLA / TAT rules with escalation | Real version of the removed fake TAT widget | TeleCRM |
| Email channel (2-way, templates, sequences) | Many B2B buyers prefer it | Salesmate, Pipedrive |
| Mobile app (calls from the rep's phone, call-log sync) | Field and phone-first teams | TeleCRM, Salesmate |
| Audit log UI and data export (DPDP Act) | Compliance for Indian customers | Zoho |
| Billing (Razorpay/Stripe), plans, seat limits, usage metering | Needed to charge | All |
| White-label (branding, custom domain) | Agency or reseller tier | Removed fake pages; needs backend |
