# AstroAdmin — Product Requirements

## Original Problem Statement
Build an admin panel for a two-app AstroTalk-like platform (User app + Guruji app). The admin panel is the central console with **10 sections**:
1. Dashboard  2. Users  3. Gurujis  4. Schedule  5. E-commerce  6. Consultation Reports  7. Payments & Payouts  8. Content & Language  9. Support & Notifications  10. System Settings

Starting with the Dashboard which displays 5 KPIs (Total Users, Total Gurujis, Total Consultations, Total Earnings ₹, Total Complaints) plus a date-range filter with an **All Time** option.

## User Choices (Feb 2026)
- Currency: INR (₹)
- Data: mock for now
- Visual style: distinctive — "surprise me"
- Sidebar: all 10 sections wired

## Architecture
- **Backend:** FastAPI, single `/api/dashboard` endpoint with query params `preset|start_date|end_date`. In-memory 400-day synthetic time series generator. Deltas computed vs the immediately preceding equivalent window.
- **Frontend:** React + Tailwind + shadcn UI + recharts + phosphor-icons. Dark cosmic theme with orange `#FF6B00` primary. `AdminLayout` shell with responsive sidebar (mobile drawer + backdrop) and sticky glass header.

## Implemented (2026-02)
- Cosmic dark theme (Outfit + Plus Jakarta Sans, orange accent, tracing-beam KPI, grid-borders)
- Fixed sidebar with 10 links (`data-testid=sidebar-link-<slug>`) + mobile drawer with hamburger
- Sticky header: breadcrumb, wired search (Enter → toast), notifications (toast), profile + sign-out (toast)
- Dashboard: 5 KPI cards, Earnings & Consultations dual-area chart, Topic split bars, New Users bar chart, Top Gurujis leaderboard, Recent Consultations table
- Date range filter: All Time / Today / 7d / 30d / 90d presets + shadcn 2-month range calendar with Apply/Clear
- Backend validation: 422 for malformed dates, reversed ranges, unknown presets
- Placeholder pages for 9 non-dashboard sections

## Verified
- iteration_1 & iteration_2 tests: 12/12 backend, all requested frontend flows on desktop + 390×844 mobile.

## Backlog (P0/P1/P2)
- **P0 next:** Users section (list, filters, KYC status, block/unblock)
- **P0 next:** Gurujis section (onboarding queue, rate cards, availability)
- **P1:** Schedule (calendar + slot mgmt), Consultation Reports (records + refunds), Payments & Payouts (wallet + payout runs)
- **P1:** E-commerce (products/orders), Content & Language (i18n copies + push templates)
- **P2:** Support & Notifications (tickets + broadcast), System Settings (roles, commission, feature flags)
- **P2:** Real MongoDB models replacing mock generator; JWT admin auth; realtime activity via SSE

## Iteration 3–4 (Gurujis section — 2026-02)
- Backend: `/api/gurujis/pending`, `/gurujis/{id}/approve|reject` (409 guard on non-pending), `/gurujis/{id}/documents/{aadhaar|certification}`, `/gurujis`, `/gurujis/{id}`, `/gurujis/{id}/reviews|orders|consultations`, `/consultations` (approved-only + type filter), `/consultations/{id}/paid`.
- MongoDB seed on startup (idempotent): 8 pending + 10 approved gurujis, per-minute rate cards (chat/call/video), ~350 consultations, reviews, orders.
- Frontend: `/gurujis` page with two tabs (New Registration + Activity), profile drawer with 5 tabs (Profile · Ratings · Orders · History · Wallet), Paid switch mirrors to wallet in-place.
- Shared helper `lib/filters.js#resolveRangeParams` for preset→date-range translation.
- Verified iteration_4: 36/36 backend serial, all frontend regressions green.

## Iteration 5–6 (Gurujis: PAN + Blacklist — 2026-02)
- Added PAN card as a third document (`pan_number`, `pan_image`, `pan_approved`) alongside Aadhaar + Certification.
- Blacklist workflow: `POST /gurujis/{id}/blacklist` (approved→blacklisted), `POST /gurujis/{id}/unblacklist` (blacklisted→approved), `GET /gurujis/blacklisted`. All state transitions guarded via `modified_count` check → race-safe 409.
- Blacklisted gurujis excluded from `/gurujis` and `/consultations` — they cannot be selected for new consultations.
- New third tab "See Blacklisted" with grayscale avatars, Restore action, and Get Info drilldown. Approved profile now shows a red "Blacklist Guruji" button; blacklisted profile shows a green "Restore Access" button.
- Fixed race condition (modified_count guard), mobile tab wrap, and broken PAN image URL.
- Verified iteration_6: 17/17 focused backend + 100% frontend regression checks.

## Iteration 7–9 (Docs UX — 2026-02)
- Removed PAN Card entirely (frontend + backend seed + endpoint whitelist). Every guruji profile now has exactly two documents: Aadhaar + Certification.
- Each document exposes View (opens full-screen `DocumentPreviewDialog`) and Download controls in every context — pending list rows, approved profile DocRow, and inside the fullscreen dialog itself.
- Downloads unified through `/app/frontend/src/lib/download.js` (`downloadDocument(url, filename)`), which fetches → Blob → object URL so browser download events fire even for cross-origin images. Graceful fallback opens in new tab if fetch/CORS fails.
- Fullscreen dialog is truly viewport-sized (`w-screen h-screen sm:w-[96vw] sm:h-[92vh]`) — measured 1843×994 at 1920×1080 (96% × 92%).
- Verified iteration_9: all functional tests green (100% frontend browser download events captured for pending + approved paths). Prod build `yarn build` compiles clean with zero ESLint errors.

## Iteration 10 (Users + Schedule + Payments + Content + All Gurujis + Bank — 2026-02)
- **Users** page with 3 tabs (All Users, Kundli's, Activity & Consultation) + rich UserProfileSheet with 4 sub-tabs (Kundli, Activity, E-Commerce, Wallet). Client-side jsPDF for Kundli downloads (both types).
- **Schedule** page with search, type/status/date/sort filters, pagination (10/25/50/100), View Details dialog, XLSX + CSV export via SheetJS.
- **Payments & Payouts** page with 3 sub-tabs: Kundli Payments, Consultation Payments (with configurable commission % — GET/PATCH `/config/commission`), and Payable to Guruji (mark-paid + audit trail with revert-with-confirmation).
- **Content & Language** page with 3 sub-tabs: Banners (User/Guruji, with reorder, toggle, delete, add), Notifications (User/Guruji separate, send + history), Languages (add/toggle) + Translations (add/edit/delete key/value pairs).
- **All Gurujis** tab in Gurujis with search. Guruji Wallet now shows the bank details (bank name / holder / account / IFSC / UPI ID) uploaded during registration.
- Backend now includes: audit_log for payout status changes; commission_pct configurable end-to-end; users + user_orders collections; schedules; banners with per-app scoping; notifications with `users`|`gurujis` audience isolation; languages + translations key-value system.
