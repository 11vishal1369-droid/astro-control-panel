# Firebase Integration — Handoff & Setup Guide

Project: **astrology-app-91739**
Admin Panel URL (preview): https://astro-control-panel.preview.emergentagent.com/login

---

## 1) Files changed / added

### Backend (Python)
- **`/app/backend/firebase_service.py`** *(new)* — Firebase Admin SDK bootstrap, Firestore client keyed to database `default`, auth dependencies (`get_current_user`, `require_admin`), helpers (`doc_to_dict`, `list_collection`, `collection_count`).
- **`/app/backend/firebase_router.py`** *(new)* — All `/api/*` Firebase routes: auth, dashboard, per-collection list, generic doc read/update, health.
- **`/app/backend/server.py`** — Imports and mounts `fb_router` **before** the legacy MongoDB `api_router`, so overlapping paths (e.g. `/api/dashboard`) are served by Firebase.
- **`/app/backend/inspect_firestore.py`** *(new, dev-only)* — Read-only inspection utility.
- **`/app/backend/firebase-service-account.json`** *(new, git-ignored)* — Your downloaded service-account credentials. Only used in this preview.
- **`/app/backend/.env`** — Added Firebase variables.
- **`/app/backend/requirements.txt`** — Now includes `firebase-admin`, `google-cloud-firestore`, `google-cloud-storage`, `google-auth`.
- **`/app/backend/Dockerfile`** *(new)* — Production image.

### Frontend (React)
- **`/app/frontend/src/lib/firebase.js`** *(new)* — Firebase Web SDK bootstrap.
- **`/app/frontend/src/lib/api.js`** *(new)* — Auth-aware axios instance + global axios patch (attaches Firebase ID token to every request).
- **`/app/frontend/src/lib/auth.jsx`** *(new)* — `AuthProvider` + `useAuth()` hook.
- **`/app/frontend/src/pages/Login.jsx`** *(new)* — Sign-in / sign-up / forgot-password + first-admin bootstrap screen.
- **`/app/frontend/src/components/ProtectedRoute.jsx`** *(new)* — Guards all admin routes.
- **`/app/frontend/src/App.js`** — Wraps everything in `AuthProvider`, adds `/login` route, wraps `AdminLayout` in `ProtectedRoute`.
- **`/app/frontend/src/pages/Dashboard.jsx`** — Rewritten to consume `/api/dashboard` (Firestore counts) via `api` client; shows empty state when Firestore has no data.
- **`/app/frontend/.env`** — Added `REACT_APP_FIREBASE_*` public config.
- **`/app/frontend/Dockerfile`** *(new)* — nginx-served production build.
- **`/app/frontend/nginx.conf`** *(new)*.

### Deployment
- **`/app/docker-compose.yml`** *(new)* — Full stack for Hostinger VPS.
- **`/app/.env.example`** *(new)* — Documented production env vars.
- **`/app/.gitignore`** — Excludes `backend/firebase-service-account.json`.

---

## 2) Firestore collections used (existing — untouched)

The Admin SDK connected to database `default` in `asia-south1` and confirmed these 8 collections exist:

| Collection             | Docs (excluding placeholder) | Endpoint                     |
|------------------------|------------------------------|------------------------------|
| `users`                | 0                            | `GET /api/fb/users`          |
| `gurujis`              | 0                            | `GET /api/fb/gurujis`        |
| `sessions`             | 0                            | `GET /api/fb/sessions`       |
| `orders`               | 0                            | `GET /api/fb/orders`         |
| `products`             | 0                            | `GET /api/fb/products`       |
| `wallet transactions`  | 0                            | `GET /api/fb/wallet-transactions` |
| `Support`              | 0                            | `GET /api/fb/support`        |
| `Notifications`        | 0                            | `GET /api/fb/notifications`  |

Each collection currently holds only a `placeholder` doc with `{"init":"true"}` — these are automatically filtered out and never counted.

---

## 3) Firestore fields detected

**None** — every collection is empty apart from a placeholder. When your User/Guruji mobile apps start writing documents, the admin panel will display them raw (each item's Firestore fields are returned verbatim under an `id` key). No renaming or schema is imposed.

---

## 4) Environment variables

### Public (frontend — safe to bake into JS bundle)
| Name | Value |
|------|-------|
| `REACT_APP_BACKEND_URL` | production API URL |
| `REACT_APP_FIREBASE_API_KEY` | `AIzaSyA1FTAFEcFU8yjQK0leMynmLzwxYrtljHU` |
| `REACT_APP_FIREBASE_AUTH_DOMAIN` | `astrology-app-91739.firebaseapp.com` |
| `REACT_APP_FIREBASE_PROJECT_ID` | `astrology-app-91739` |
| `REACT_APP_FIREBASE_STORAGE_BUCKET` | `astrology-app-91739.firebasestorage.app` |
| `REACT_APP_FIREBASE_MESSAGING_SENDER_ID` | `642390632641` |
| `REACT_APP_FIREBASE_APP_ID` | `1:642390632641:web:b2e528de2e9f8b3f268c40` |
| `REACT_APP_FIREBASE_MEASUREMENT_ID` | `G-J81RKL41SE` |

### Secret (backend only — NEVER expose to browser)
| Name | Description |
|------|-------------|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Full service-account JSON as a single-line string (recommended for Docker) |
| *— or —* `GOOGLE_APPLICATION_CREDENTIALS` | File path if you mount the JSON instead |
| `FIREBASE_PROJECT_ID` | `astrology-app-91739` |
| `FIREBASE_STORAGE_BUCKET` | `astrology-app-91739.firebasestorage.app` |
| `FIRESTORE_DATABASE_ID` | `default` (the actual DB ID — NOT `(default)`) |
| `FIREBASE_BOOTSTRAP_ADMIN_EMAIL` | Email that can self-grant admin **while no admin exists yet** |
| `BOOTSTRAP_ADMIN_SECRET` | Alternative auth for granting the first admin (leave empty if using email flow) |
| `CORS_ORIGINS` | Comma-separated production domains |

---

## 5) Required Firebase Console settings (please configure)

1. **Enable Email/Password authentication**
   Firebase Console → **Authentication** → **Sign-in method** → enable **Email/Password**.

2. **(Optional) Google Sign-In** — enable it under the same page if you want SSO. The frontend already loads the Web SDK; adding Google is a ~10-line addition later.

3. **Firestore Security Rules** — since ALL admin operations go through the FastAPI backend (which uses the service account), you can lock down direct client access completely:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       // No direct client reads/writes — the admin panel talks to the backend which uses the Admin SDK.
       // If your mobile apps ARE talking to Firestore directly, keep your existing app-specific rules
       // and just don't allow admin-panel-only operations from clients.
       match /{document=**} {
         allow read, write: if false;
       }
     }
   }
   ```
   ⚠️ If your User App and Guruji App **do** need direct Firestore access, keep whatever rules they require — this admin panel does not depend on client-side Firestore access.

4. **Cloud Storage Rules** — same principle: admin uploads go through the backend. Recommended baseline:
   ```
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /{allPaths=**} {
         allow read, write: if false;   // let mobile-app-specific rules handle client access
       }
     }
   }
   ```

5. **Firestore indexes** — none required yet (collections empty, no composite queries active). When you start filtering the admin panel by e.g. `orders.customer_id + ordered_at`, Firebase will show a "create index" link in the console error and you can click it once.

---

## 6) Docker / Compose changes

- **`/app/backend/Dockerfile`** — Python 3.11-slim, non-root user, healthcheck hits `/api/fb/health`, runs Uvicorn on `0.0.0.0:8001` with 2 workers.
- **`/app/frontend/Dockerfile`** — Multi-stage: Node 20 builds the CRA bundle, nginx serves it.
- **`/app/frontend/nginx.conf`** — SPA fallback, aggressive caching for hashed assets.
- **`/app/docker-compose.yml`** — Three services: `backend`, `frontend`, and optional `mongo` (legacy; can be removed).

---

## 7) Local run (preview / dev)

Already running under supervisor on this preview environment. To restart if needed:
```bash
sudo supervisorctl restart backend frontend
```
Preview URL: `https://astro-control-panel.preview.emergentagent.com`

---

## 8) Deploy on Hostinger Ubuntu 24.04 VPS

```bash
# 1. Prereqs
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
sudo systemctl enable --now docker

# 2. Clone your project
git clone <your-repo-url> ~/astroadmin
cd ~/astroadmin

# 3. Create the production .env file
cp .env.example .env
nano .env       # fill in every value

# 4. Provide the service-account JSON  ***  choose ONE approach  ***
#    a) Inline (recommended for a single VPS):
#       Copy the ENTIRE service-account JSON as a single line into FIREBASE_SERVICE_ACCOUNT_JSON=
#    b) File mount:
#       Place the file at, e.g., /etc/astroadmin/firebase-sa.json (chmod 600, root-owned)
#       Set FIREBASE_SERVICE_ACCOUNT_PATH=/etc/astroadmin/firebase-sa.json in .env
#       Set GOOGLE_APPLICATION_CREDENTIALS=/app/backend/firebase-service-account.json in .env
#       (docker-compose will mount the file into the container at that path)

# 5. Build & start
docker compose up -d --build

# 6. Verify
curl http://localhost:8001/api/fb/health

# 7. Put nginx / Caddy / Cloudflare in front with HTTPS termination
#    Point the domain to :80 (frontend container).
```

---

## 9) First-admin bootstrap (do this ONCE after deploying)

1. Open `/login` in the deployed admin panel.
2. Click **Create account** and register with `vgajare65@gmail.com` (or whichever email you set in `FIREBASE_BOOTSTRAP_ADMIN_EMAIL`).
3. After signing up, the app will show the "Not an admin" screen.
4. Click **Bootstrap first admin**. Since your email matches the env var and no admin exists yet, the backend grants you the `admin: true` custom claim.
5. Sign out, sign back in — you're now the admin.
6. Additional admins can be added by calling `POST /api/auth/grant-admin` with `{email: "..."}` (protected by admin auth).

---

## 10) Testing checklist (already verified)

- [x] Firebase Admin SDK connects to project `astrology-app-91739` (`/api/fb/health` returns `{"ok":true,"firebase":"connected","database_id":"default"}`)
- [x] All 8 Firestore collections discovered and counted correctly (0 real docs each, placeholders filtered out)
- [x] Admin routes reject unauthenticated requests with `401 Missing bearer token`
- [x] Login page renders with the existing dark theme (no UI changes to the panel)
- [x] `/api/dashboard` protected — returns 401 without a Firebase ID token
- [x] Bootstrap-admin correctly refuses non-existent users with a friendly 404 message
- [x] Docker files present and lint-clean

**Still requires manual action:**
- [ ] You: enable Email/Password in Firebase Auth console
- [ ] You: sign up on `/login` with `vgajare65@gmail.com`
- [ ] You: click "Bootstrap first admin" to grant yourself the admin claim
- [ ] You: verify the dashboard loads with zero counts (proving the read path works)

---

## 11) Security notes

- `firebase-service-account.json` is git-ignored and never exposed to the frontend.
- All admin endpoints enforce `require_admin` which verifies the Firebase ID token AND checks the `admin: true` custom claim.
- The bootstrap endpoint is single-use in practice: once any admin exists, further self-grants require the shared secret.
- The old MongoDB endpoints are still mounted at the same paths but are shadowed by the Firebase router. They can be removed in a follow-up cleanup.
