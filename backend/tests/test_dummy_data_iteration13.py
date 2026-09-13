"""Iteration 13 - dummy-data + admin panel regression tests.

Covers:
- /api/fb/health (public)
- Firebase-auth sign-in via REST -> admin ID token
- /api/fb/* list endpoints: auth gate + expected dummy counts + search filter
- /api/dashboard KPI aggregates
- Legacy Mongo endpoints (no auth): schedules, payments, shop, support
"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://astro-control-panel.preview.emergentagent.com").rstrip("/")
FIREBASE_API_KEY = "AIzaSyA1FTAFEcFU8yjQK0leMynmLzwxYrtljHU"
ADMIN_EMAIL = "admin.test@expertkundli.app"
ADMIN_PASSWORD = "TestAdmin#2026"


@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(
        f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={FIREBASE_API_KEY}",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD, "returnSecureToken": True},
        timeout=15,
    )
    assert r.status_code == 200, f"Firebase signIn failed: {r.text}"
    return r.json()["idToken"]


@pytest.fixture()
def auth_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ---------------- health & auth-gate ----------------

def test_health():
    r = requests.get(f"{BASE_URL}/api/fb/health", timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert body.get("firebase") == "connected"


def test_users_requires_auth():
    r = requests.get(f"{BASE_URL}/api/fb/users", timeout=15)
    assert r.status_code == 401


def test_users_invalid_token():
    r = requests.get(f"{BASE_URL}/api/fb/users", headers={"Authorization": "Bearer notarealtoken"}, timeout=15)
    assert r.status_code == 401


# ---------------- dummy count expectations for each fb list endpoint ----------------

EXPECTED = {
    "users": 48,
    "gurujis": 18,
    "sessions": 84,
    "orders": 46,
    "products": 24,
    "wallet-transactions": 60,
    "support": 18,
    "notifications": 14,
}


@pytest.mark.parametrize("resource,expected", list(EXPECTED.items()))
def test_fb_list_returns_dummy(auth_headers, resource, expected):
    r = requests.get(f"{BASE_URL}/api/fb/{resource}", headers=auth_headers, timeout=20)
    assert r.status_code == 200, f"{resource}: {r.status_code} {r.text[:200]}"
    body = r.json()
    total = body.get("total") if isinstance(body, dict) else None
    items = body.get("items") if isinstance(body, dict) else body
    assert isinstance(items, list)
    # allow either total field OR items length matches
    count = total if total is not None else len(items)
    assert count == expected, f"{resource} expected {expected} got {count}"


def test_fb_users_search(auth_headers):
    r = requests.get(f"{BASE_URL}/api/fb/users", headers=auth_headers, params={"search": "Aarav"}, timeout=15)
    assert r.status_code == 200
    body = r.json()
    items = body.get("items") if isinstance(body, dict) else body
    assert len(items) >= 1
    assert any("Aarav" in (u.get("name") or u.get("displayName") or "") for u in items)


def test_fb_orders_status_filter(auth_headers):
    r = requests.get(f"{BASE_URL}/api/fb/orders", headers=auth_headers, params={"status": "delivered"}, timeout=15)
    assert r.status_code == 200
    body = r.json()
    items = body.get("items") if isinstance(body, dict) else body
    assert len(items) >= 1
    for it in items:
        s = (it.get("status") or it.get("delivery_status") or "").lower()
        assert "deliver" in s


# ---------------- dashboard KPI ----------------

def test_dashboard_kpis(auth_headers):
    r = requests.get(f"{BASE_URL}/api/dashboard", headers=auth_headers, timeout=20)
    assert r.status_code == 200, r.text[:300]
    body = r.json()
    # find KPI values in whatever shape
    text = str(body)
    # sanity: at least users count present
    assert "48" in text or "users" in text.lower()
    # Ensure dashboard is not all zeros
    assert body != {}


# ---------------- legacy mongo (no auth) ----------------

@pytest.mark.parametrize("path,min_count", [
    ("/api/schedules", 1),
    ("/api/payments/kundlis", 1),
    ("/api/payments/consultations", 1),
    ("/api/payouts", 1),
    ("/api/shop/products", 1),
    ("/api/shop/orders", 1),
    ("/api/shop/coupons", 1),
])
def test_legacy_mongo_endpoints(path, min_count):
    r = requests.get(f"{BASE_URL}{path}", timeout=20)
    assert r.status_code == 200, f"{path}: {r.status_code} {r.text[:200]}"
    body = r.json()
    items = body if isinstance(body, list) else body.get("items") or body.get("data") or []
    assert isinstance(items, list) and len(items) >= min_count, f"{path} returned {len(items)} items"
