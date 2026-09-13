"""
Iteration 13 — Firebase-only data source + search/filter params.

Covers:
  * /api/fb/health
  * /api/dashboard auth + empty_state
  * All /api/fb/* list endpoints with search/status/date/page params (no 5xx)
  * URL-encoded phone search (+91) must not hit a Mongo regex path
  * /api/fb/support?audience=
  * invalid date -> 422
  * Legacy Mongo routes must now return empty (mock-data wipe proof)

An admin ID token is minted locally from the service-account JSON via a custom
token, then exchanged through Identity Toolkit for a real ID token. The throw
away auth user is deleted in teardown.
"""
import os
import sys

import pytest
import requests
from dotenv import dotenv_values

sys.path.insert(0, "/app/backend")

frontend_env = dotenv_values("/app/frontend/.env")
backend_env = dotenv_values("/app/backend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL is missing from env and /app/frontend/.env")
BASE_URL = base_url.rstrip("/")
WEB_API_KEY = frontend_env.get("REACT_APP_FIREBASE_API_KEY")

TEST_UID = "TEST_qa_admin_iter13"

FB_LIST_ENDPOINTS = [
    "/api/fb/users",
    "/api/fb/gurujis",
    "/api/fb/sessions",
    "/api/fb/orders",
    "/api/fb/products",
    "/api/fb/wallet-transactions",
    "/api/fb/support",
    "/api/fb/notifications",
]

STD_PARAMS = {
    "search": "anything",
    "status": "all",
    "start_date": "2020-01-01",
    "end_date": "2030-12-31",
    "page": 1,
    "page_size": 25,
}


# --------------------------------------------------------------------------- #
# fixtures
# --------------------------------------------------------------------------- #
@pytest.fixture(scope="session")
def api_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(api_client):
    """Mint an ID token carrying {admin:true} using the service account."""
    if not WEB_API_KEY:
        pytest.skip("REACT_APP_FIREBASE_API_KEY missing — cannot exchange custom token")
    try:
        import firebase_admin
        from firebase_admin import auth as fb_auth, credentials
    except Exception as e:  # pragma: no cover
        pytest.fail(f"firebase_admin unavailable: {e}")

    if not firebase_admin._apps:
        cred_path = backend_env.get("GOOGLE_APPLICATION_CREDENTIALS")
        firebase_admin.initialize_app(credentials.Certificate(cred_path))

    custom = fb_auth.create_custom_token(TEST_UID, {"admin": True})
    r = api_client.post(
        f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key={WEB_API_KEY}",
        json={"token": custom.decode(), "returnSecureToken": True},
    )
    if r.status_code != 200:
        pytest.fail(f"custom-token exchange failed {r.status_code}: {r.text[:300]}")
    token = r.json()["idToken"]
    yield token
    try:
        fb_auth.delete_user(TEST_UID)
    except Exception:
        pass


@pytest.fixture(scope="session")
def auth_client(admin_token):
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json",
                      "Authorization": f"Bearer {admin_token}"})
    return s


# --------------------------------------------------------------------------- #
# health
# --------------------------------------------------------------------------- #
class TestHealth:
    def test_fb_health(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/fb/health", timeout=30)
        assert r.status_code == 200, r.text[:300]
        d = r.json()
        assert d["ok"] is True
        assert d["firebase"] == "connected"
        assert d["database_id"] == "default"


# --------------------------------------------------------------------------- #
# auth gating
# --------------------------------------------------------------------------- #
class TestAuthGating:
    def test_dashboard_requires_auth(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/dashboard", timeout=30)
        assert r.status_code == 401, f"expected 401, got {r.status_code}: {r.text[:300]}"

    @pytest.mark.parametrize("ep", FB_LIST_ENDPOINTS)
    def test_fb_list_requires_auth(self, api_client, ep):
        r = api_client.get(f"{BASE_URL}{ep}", params=STD_PARAMS, timeout=30)
        assert r.status_code in (401, 403), f"{ep} -> {r.status_code}: {r.text[:200]}"
        assert r.status_code < 500

    def test_admin_token_is_accepted(self, auth_client):
        r = auth_client.post(f"{BASE_URL}/api/auth/verify", timeout=30)
        assert r.status_code == 200, r.text[:300]
        assert r.json()["is_admin"] is True


# --------------------------------------------------------------------------- #
# dashboard (authenticated)
# --------------------------------------------------------------------------- #
class TestDashboard:
    def test_dashboard_firebase_shape(self, auth_client):
        r = auth_client.get(f"{BASE_URL}/api/dashboard", timeout=60)
        assert r.status_code == 200, r.text[:400]
        d = r.json()
        assert "counts" in d, f"legacy Mongo dashboard is shadowing the Firebase one: {list(d)}"
        assert "kpis" in d
        assert len(d["counts"]) == 8
        assert d["empty_state"] is True, f"counts not empty: {d['counts']}"
        for k, v in d["counts"].items():
            assert v == 0, f"count {k} = {v} (expected 0)"


# --------------------------------------------------------------------------- #
# fb list endpoints — filters
# --------------------------------------------------------------------------- #
class TestFbListFilters:
    @pytest.mark.parametrize("ep", FB_LIST_ENDPOINTS)
    def test_full_param_set(self, auth_client, ep):
        r = auth_client.get(f"{BASE_URL}{ep}", params=STD_PARAMS, timeout=60)
        assert r.status_code == 200, f"{ep} -> {r.status_code}: {r.text[:300]}"
        d = r.json()
        assert d["items"] == []
        assert d["total"] == 0
        assert d["page"] == 1
        assert d["page_size"] == 25

    @pytest.mark.parametrize("ep", FB_LIST_ENDPOINTS)
    def test_no_params(self, auth_client, ep):
        r = auth_client.get(f"{BASE_URL}{ep}", timeout=60)
        assert r.status_code == 200, f"{ep} -> {r.status_code}: {r.text[:300]}"
        assert r.json()["total"] == 0

    def test_plus_phone_search_no_regex_crash(self, auth_client):
        r = auth_client.get(f"{BASE_URL}/api/fb/users", params={"search": "+91"}, timeout=60)
        assert r.status_code == 200, r.text[:300]
        assert r.json() == {"items": [], "total": 0, "page": 1, "page_size": 25}

    @pytest.mark.parametrize("needle", ["(", "[a-z]+", ".*", "%", "'; DROP", "\\"])
    def test_regex_metachar_searches(self, auth_client, needle):
        r = auth_client.get(f"{BASE_URL}/api/fb/users", params={"search": needle}, timeout=60)
        assert r.status_code == 200, f"search={needle!r} -> {r.status_code}: {r.text[:200]}"

    @pytest.mark.parametrize("audience", ["user", "guruji"])
    def test_support_audience(self, auth_client, audience):
        r = auth_client.get(f"{BASE_URL}/api/fb/support",
                            params={"audience": audience, "search": "x", "status": "all"}, timeout=60)
        assert r.status_code == 200, r.text[:300]
        d = r.json()
        assert d["items"] == [] and d["total"] == 0

    def test_invalid_start_date_422(self, auth_client):
        r = auth_client.get(f"{BASE_URL}/api/fb/users", params={"start_date": "invalid"}, timeout=60)
        assert r.status_code == 422, f"expected 422, got {r.status_code}: {r.text[:300]}"
        assert "detail" in r.json()

    def test_invalid_end_date_422(self, auth_client):
        r = auth_client.get(f"{BASE_URL}/api/fb/users", params={"end_date": "31-12-2030"}, timeout=60)
        assert r.status_code == 422, f"expected 422, got {r.status_code}: {r.text[:300]}"

    def test_page_size_bounds(self, auth_client):
        assert auth_client.get(f"{BASE_URL}/api/fb/users", params={"page": 0}, timeout=30).status_code == 422
        assert auth_client.get(f"{BASE_URL}/api/fb/users", params={"page_size": 5000}, timeout=30).status_code == 422


# --------------------------------------------------------------------------- #
# regression: legacy Mongo routes must be empty
# --------------------------------------------------------------------------- #
class TestLegacyMongoWiped:
    @pytest.mark.parametrize("ep,params", [
        ("/api/users", {}),
        ("/api/gurujis", {}),
        ("/api/schedule", {}),
        ("/api/shop/products", {}),
        ("/api/shop/orders", {}),
        ("/api/support/tickets", {"audience": "user"}),
        ("/api/support/tickets", {"audience": "guruji"}),
    ])
    def test_legacy_list_is_empty(self, api_client, ep, params):
        r = api_client.get(f"{BASE_URL}{ep}", params=params, timeout=30)
        assert r.status_code < 500, f"{ep} -> {r.status_code}: {r.text[:200]}"
        if r.status_code != 200:
            pytest.skip(f"{ep} not public ({r.status_code})")
        d = r.json()
        if isinstance(d, dict) and "total" in d:
            assert d["total"] == 0, f"{ep} still has {d['total']} mock rows"
            assert d.get("items") == []
        elif isinstance(d, list):
            assert d == [], f"{ep} still returns {len(d)} mock rows"

    @pytest.mark.parametrize("ep,params,collection", [
        ("/api/schedules", {}, "schedules"),
        ("/api/payments/kundlis", {}, "kundli_payments"),
        ("/api/content/notifications", {}, "notifications"),
    ])
    def test_wipe_missed_collections(self, api_client, ep, params, collection):
        """These Mongo collections are NOT in on_startup_wipe_mock_data()'s list,
        so they still serve hardcoded mock rows to the admin UI."""
        r = api_client.get(f"{BASE_URL}{ep}", params=params, timeout=30)
        assert r.status_code == 200, r.text[:200]
        d = r.json()
        rows = d.get("items", [])
        total = d.get("total", d.get("totals", {}).get("total", len(rows)))
        assert total == 0 and rows == [], (
            f"{ep} still returns {total} mock rows — Mongo collection "
            f"'{collection}' is missing from the startup wipe list"
        )

    def test_legacy_banners_empty(self, api_client):
        r = api_client.get(f"{BASE_URL}/api/banners", timeout=30)
        if r.status_code != 200:
            pytest.skip(f"/api/banners -> {r.status_code}")
        d = r.json()
        rows = d.get("items", d) if isinstance(d, dict) else d
        assert not rows, f"/api/banners still has {len(rows)} mock rows"
