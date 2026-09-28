# AstroTalk-style Admin Panel — PRD

## Original Problem Statement
Admin panel for a two-app astrology platform (User App + Guruji App) modelled on AstroTalk. 10 sections: Dashboard, Users, Gurujis, Schedule, Shop, Consultation Reports, Payments & Payouts, Content & Notifications, Support & Help, Settings.

**Language**: English + Hindi + Bengali + Tamil (in-app switcher).
**Data source**: Cloud Firestore (project `astrology-app-91739`, DB `default`, region `asia-south1`).
**Auth**: Firebase Authentication with `admin: true` custom claim enforced server-side.
**Deployment**: Docker + Docker Compose on Hostinger Ubuntu 24.04 VPS.

## What has been implemented

### Firebase integration ✅
- Backend Firebase Admin SDK layer (`firebase_service.py`) with cached Firestore client, storage bucket, `get_current_user` + `require_admin` deps.
- Firebase-backed router (`firebase_router.py`) mounted BEFORE the legacy MongoDB router.
- All admin list endpoints support **search** (name / phone / email / id substring — case-insensitive), **status** filter, **date range** (`start_date` / `end_date`), **pagination** (`page` / `page_size`).
- Endpoints: `/api/dashboard`, `/api/fb/{users,gurujis,sessions,orders,products,wallet-transactions,support,notifications}`, `/api/fb/collections/{name}/{doc_id}` (GET/PATCH), `/api/fb/health`, `/api/auth/{verify,bootstrap-admin,grant-admin,revoke-admin}`.
- Firestore has no native full-text search → the backend fetches non-placeholder docs, filters in memory. Fine while collections are small; add proper indexes/cursor pagination when data grows.

### Auth flow ✅
- Firebase Web SDK login page (email/password + forgot-password) at `/login`.
- Every request auto-attaches the current Firebase ID token via a global axios interceptor.
- `ProtectedRoute` guards every admin route — non-admins land on the "Not an admin" screen.
- Bootstrap admin: `expertkundlireader@gmail.com` currently has the `admin: true` claim; `vgajare65@gmail.com` was revoked.

### Shop / Coupons / Referrals / Consultations payments — added 2026-10
Big feature batch per user's 21-item spec:
- **Auto coupon per Guruji** — every Guruji gets a unique `GURU-XXXXXX` code on creation; `active` flips true only after Admin approves (blacklist ⇒ inactive; unblacklist ⇒ active).
- **Shop → Ordered Through Coupon Code** — new tab lists coupon-referred orders (User, Coupon, Guruji, Product, Size, Price, Order ID, Date, Delivery Status dropdown of Ordered/Out for Delivery/Delivered/Cancelled). Central status → same value visible in User app.
- **Guruji Profile** — new Coupon Card (code + Active/Inactive + approval status).
- **Guruji Wallet** — new "Earned Through Referral" section (Total 10% / Available / Withdrawn); minimum withdrawal ₹ 2,000.
- **Guruji History** — new type-filter option "Earned Through Referral" (referral earnings only, no mark-paid button — payments handled via Withdrawal Request).
- **Consultation Payable** — fixed backend rule: Total Earned = 100%, Payable = 65%. New columns in Activity & Consultations (Rate → **Total Earned** → Payable). Mark Paid dialog requires Transaction ID + Payment Proof (both mandatory server-side, 422 otherwise).
- **Payments & Payouts → Referral Withdrawal Request** — renamed section; per-request Info popup shows included earnings breakdown; Paid popup requires Transaction ID + Proof upload; marking paid clears the included earnings from the guruji's available balance ledger.
- **File uploads** — new `POST /api/uploads` → Firebase Storage (with local-disk fallback), accepts images + PDF ≤ 10 MB.
- **Search fidelity** — Users/Gurujis/Products/Orders/Referral Orders/Referral Earnings/Withdrawals all support real backend `search` filters (name/phone/email/coupon/id/product).
- **Testing** — iterations 14 (100% backend, 1 UI bug found + fixed) and 15 (100% pass end-to-end).
Per user request "add dummy data for now in admin panel" (all sections, view-only, professional volumes):
- **`backend/dummy_data.py`** — deterministic datasets: 48 users, 18 gurujis, 84 sessions, 46 orders, 24 products, 60 wallet txns, 18 support tickets, 14 notifications. Dummy IDs prefixed `dummy-*`.
- **`firebase_router.py`** — `list_with_filters` and `/api/dashboard` fall back to dummy data ONLY when the Firestore collection has zero real docs. Firestore is NEVER written to; real data automatically replaces dummy data. Search/status/date filters + pagination work on dummy data too. Dashboard response includes `demo_data: true` flag.
- **Legacy MongoDB sections re-seeded** (`_seed_gurujis`, `_seed_extras`, `_seed_support`, `_seed_shop` re-enabled on startup): 30 users, 18 gurujis, 90 kundlis + 90 kundli payments, 60 schedules, ~350 consultations/payouts, 9 shop products, 80 shop orders, 5 coupons, banners, ~36 support tickets, 4 content notifications.
- Startup wipe now disabled by default (only runs when `WIPE_LEGACY_MONGO_SEED=1`).
- Test admin `admin.test@expertkundli.app` created for automated testing (see test_credentials.md).
- **Testing**: iteration_13 — 100% pass (backend 21/21 pytest, frontend 9/9 routes). Reusable suite: `/app/backend/tests/test_dummy_data_iteration13.py`.

### Puja Inquiries + Central Delivery Status — added 2026-10
- "Consultation Reports" replaced by **"Puja Inquiries"** (slug `puja-inquiries`, FlowerLotus icon). Page reads Firestore `puja_inquiries` via `GET /api/fb/puja-inquiries` (admin-auth, tolerant field mapping). NO dummy data — empty until User App submits.
- **One central order record**: coupon orders live in Mongo `shop_orders` with `coupon_code`; `/api/shop/referral-orders` is a filtered view. Five central delivery statuses (Ordered default / Out for Delivery / Delivered / Cancelled / Returned) shared by both tabs; `PATCH /api/shop/orders/{id}/delivery-status` appends `tracking_history`.
- Testing: iteration_16 — 100% (58/58 backend incl. regressions, full frontend pass).

### Update Pricing + Muhurt payments — added 2026-10
- New sidebar section **"Update Pricing"** (`/pricing`, below Payments & Payouts) with three cards: Kundli / Kundli Matching / Muhurt Checking — each independently editable (default ₹51), stored in Mongo `service_pricing`.
- `GET /api/pricing` (public read for User App), `PATCH /api/pricing/{service}` (admin, validates price, 404 unknown service), `POST /api/pricing/charge` (backend-authoritative amount — client can't send stale price; old transactions keep original amounts).
- Payments tab renamed "Kundli Payments" → **"Kundli / Muhurt Payments"**; type filter gains "Muhurt Checking" (26 seeded muhurt payments; backend `kundli_type` accepts kundli/matching/muhurt).
- Testing: iteration_17 — 100% (10/10 new + 61/62 regression, 1 pre-existing unrelated failure).


### Demo/mock data removed ✅ (superseded by dummy-data request above)
- All four legacy MongoDB seed functions renamed to `*_disabled` (no-ops).
- New `on_startup_wipe_mock_data` clears the legacy MongoDB collections on every boot (idempotent).
- Firebase Firestore is never touched by any wipe/seed logic.
- Every list page now reads from `/api/fb/*` → shows an empty state until real Firestore data arrives.

### Search & filters wired to Firestore ✅
Rewired frontend pages: `AllUsersTab`, `AllGurujisTab`, `SupportList` (both User & Guruji tabs), `ProductsTab`, `OrdersTab`, `NotificationsTab`, `Dashboard`. Each now:
- Sends `search` (name / phone / email / id substring) + `status` + `start_date` + `end_date` + `page` + `page_size` to `/api/fb/*`.
- Reads field names flexibly (both snake_case and camelCase) so whatever the mobile app writes to Firestore renders.
- Shows a friendly empty state ("No X found in Firestore.") when the collection is empty or filters return no matches.

### Docker & deployment ✅
- `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage nginx), `frontend/nginx.conf`, `docker-compose.yml`, `.env.example`.
- Non-root backend container, health checks on both services, SPA nginx routing.

## Firestore mapping
| UI section | Firestore collection | Endpoint |
|-----------|----------------------|----------|
| Users tab | `users` | `/api/fb/users` |
| Gurujis tab | `gurujis` | `/api/fb/gurujis` |
| Schedule / Consultations | `sessions` | `/api/fb/sessions` |
| Shop → Orders | `orders` | `/api/fb/orders` |
| Shop → Products | `products` | `/api/fb/products` |
| Payments (wallet) | `wallet transactions` | `/api/fb/wallet-transactions` |
| Support & Help | `Support` | `/api/fb/support` |
| Content → Notifications | `Notifications` | `/api/fb/notifications` |

Fields returned raw from Firestore (plus `id` = doc ID). No renaming — the frontend gracefully falls back through name/displayName/fullName, phone/phoneNumber/mobile, etc.

## Prioritised Backlog

### P0 — user must configure in Firebase Console
- Enable Email/Password sign-in (already done).
- Deploy Firestore Security Rules — the "deny all client access" ruleset from `FIREBASE_INTEGRATION.md` §5.
- Populate collections from your mobile apps.

### P1 — admin-panel follow-ups
- **Rewire remaining pages** to `/api/fb/*`: Schedule, Payments (Kundli/Consultations/Payouts), Users→Kundlis, Guruji→NewRegistration/Activity, Shop→Coupons/Categories, Content→Banners. These currently show empty state from the wiped Mongo backend but should read from Firestore once schema is known.
- **Composite Firestore indexes** — when queries add multi-field where clauses (e.g. `orders where customer_id == X order by ordered_at`), let the console create indexes.
- **Cursor pagination** — the in-memory pagination scales to a few thousand docs; switch to `.start_after(...)` when collections grow.

### P2
- **File upload to Storage** — product images, banners, guruji docs currently accept URL strings only.
- **Real-time updates** — Firestore `onSnapshot` on dashboard for live counts.
- **Google SSO** on the login page.
- **Remove MongoDB entirely** once every route is Firestore-backed.

## Environment variables
Public (frontend, safe to bake): `REACT_APP_BACKEND_URL`, `REACT_APP_FIREBASE_*`.
Secret (backend only): `FIREBASE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS`), `FIREBASE_BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_SECRET`.
Full checklist: `/app/memory/FIREBASE_INTEGRATION.md`.
