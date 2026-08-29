# AstroTalk-style Admin Panel — PRD

## Original Problem Statement
An admin panel for a two-app astrology platform (User App + Guruji App), similar to AstroTalk. 10 sections: Dashboard, Users, Gurujis, Schedule, Shop (E-commerce), Consultation Reports, Payments & Payouts, Content & Notifications, Support & Help, Settings.

**Language**: English UI with switcher for Hindi / Bengali / Tamil.

**Data source**: Cloud Firestore (project **astrology-app-91739**) — REAL data, not mock.
Authentication: Firebase Authentication (email/password + custom-claim admin role).
Deployment: Docker + Docker Compose on Hostinger Ubuntu 24.04 VPS.

## Tech Stack
- Frontend: React 19, Tailwind + Shadcn UI, Axios, date-fns, xlsx, recharts, phosphor-icons, **firebase-web-sdk v12**.
- Backend: FastAPI, **firebase-admin v6.9**, **google-cloud-firestore v2.27**, Motor (legacy).
- Data: **Cloud Firestore** (named DB `default`, region `asia-south1`).
- Auth: **Firebase Authentication** with `admin: true` custom claim enforced server-side.
- Legacy MongoDB kept only for schema-less pages (banners, coupons) until user finalises Firestore schema.

## What has been implemented (2026-02 → 2026-02 Firebase migration)

### Firebase integration (NEW)
- **Backend Firebase service layer** at `/app/backend/firebase_service.py` — Admin SDK init, Firestore client, storage bucket, `get_current_user` + `require_admin` FastAPI deps, `list_collection` + `collection_count` helpers.
- **Firebase-backed router** at `/app/backend/firebase_router.py` — mounted **before** the legacy MongoDB router so overlapping paths (like `/api/dashboard`) are served from Firestore.
- **New endpoints**:
  - `POST /api/auth/verify` (verify Firebase ID token, return `is_admin`)
  - `POST /api/auth/bootstrap-admin` (grant first admin by email match OR secret)
  - `POST /api/auth/grant-admin` (existing admins add more admins)
  - `POST /api/auth/revoke-admin`
  - `GET  /api/dashboard` (Firestore counts + KPIs + empty-state flag)
  - `GET  /api/fb/{users|gurujis|sessions|orders|products|wallet-transactions|support|notifications}` (paginated)
  - `GET  /api/fb/collections/{name}/{doc_id}` (single doc read)
  - `PATCH /api/fb/collections/{name}/{doc_id}` (merge update)
  - `GET  /api/fb/health` (public, used by Docker healthcheck)
- **Frontend Firebase shell**: `firebase.js`, `api.js` (auth-aware axios + global-axios patch), `auth.jsx` context, `Login.jsx` (sign-in/up/forgot + bootstrap first admin), `ProtectedRoute.jsx` guarding all admin routes.
- **App.js**: everything wrapped in `<AuthProvider>` and `<ProtectedRoute>`; `/login` route added.
- **Dashboard.jsx**: rewritten to consume `/api/dashboard`; shows a friendly empty-state banner when Firestore is empty.

### Docker & deployment (NEW)
- `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `/app/docker-compose.yml`, `/app/.env.example`.
- Non-root backend container, healthchecks on both services, SPA nginx routing.

### Existing modules (unchanged UI)
Dashboard, Users, Gurujis, Schedule, Shop (Products/Orders/Coupons/Categories), Payments & Payouts, Content & Notifications, Support & Help (chat), Settings (i18n + earnings calculator).

## Firestore mapping
| UI section | Firestore collection | Endpoint |
|-----------|----------------------|----------|
| Users tab | `users` | `/api/fb/users` |
| Gurujis tab | `gurujis` | `/api/fb/gurujis` |
| Sessions / Consultations | `sessions` | `/api/fb/sessions` |
| Shop → Orders | `orders` | `/api/fb/orders` |
| Shop → Products | `products` | `/api/fb/products` |
| Wallet Transactions | `wallet transactions` (space intentional) | `/api/fb/wallet-transactions` |
| Support & Help | `Support` | `/api/fb/support` |
| Content → Notifications | `Notifications` | `/api/fb/notifications` |

Fields are returned raw from Firestore (plus `id` = doc ID). No renaming, no assumptions.

## Prioritised Backlog

### P0 — user must do
- Enable Email/Password sign-in in Firebase Console
- Sign up on `/login` with `vgajare65@gmail.com` and bootstrap admin claim
- Decide on final Firestore document schema alongside mobile-app team

### P1 — admin-panel follow-ups
- Migrate remaining list pages (Users, Gurujis, Schedule, Shop-Products/Orders, Support, Notifications, Wallet) from legacy `/api/*` → `/api/fb/*` once schema stabilises
- Add filters (search, date range, status) to `/api/fb/*` endpoints (currently list-only)
- Firestore Security Rules — deploy the "deny all client access" ruleset if only mobile apps talk to Firestore directly

### P2
- Wire Firebase Storage upload flow for product images (Add Product form currently accepts URL only)
- Google SSO on the login page
- Remove MongoDB entirely once every route is Firestore-backed

## Environment variables (production)
Public (frontend, safe to bake): all `REACT_APP_FIREBASE_*` and `REACT_APP_BACKEND_URL`.
Secret (backend only): `FIREBASE_SERVICE_ACCOUNT_JSON` (or `GOOGLE_APPLICATION_CREDENTIALS`), `FIREBASE_BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_SECRET`.

Full checklist: `/app/memory/FIREBASE_INTEGRATION.md`.
