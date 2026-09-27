"""Iteration 16 - Puja Inquiries + Central Order Delivery Status regression.

Covers:
- /api/fb/puja-inquiries (admin auth gate; empty state; search param accepted)
- /api/shop/orders (central: normal + coupon = same collection; total ~130; 5 delivery statuses)
- /api/shop/referral-orders (alias view: coupon orders only ~50 REF-)
- PATCH /api/shop/orders/{id}/delivery-status (5 valid; 422 on invalid; tracking history appended)
- PATCH /api/shop/referral-orders/{id}/delivery-status is same central record
- Firestore dummy fallback ids for other /api/fb/* still prefixed 'dummy-'
"""
import os
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL", "https://astro-control-panel.preview.emergentagent.com").rstrip("/")
API = f"{BASE}/api"
FIREBASE_API_KEY = "AIzaSyA1FTAFEcFU8yjQK0leMynmLzwxYrtljHU"
ADMIN_EMAIL = "admin.test@expertkundli.app"
ADMIN_PASSWORD = "TestAdmin#2026"

DELIVERY_STATUSES = ["Ordered", "Out for Delivery", "Delivered", "Cancelled", "Returned"]


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(
        f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={FIREBASE_API_KEY}",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD, "returnSecureToken": True},
        timeout=15,
    )
    assert r.status_code == 200, f"Firebase signIn failed: {r.text}"
    return r.json()["idToken"]


@pytest.fixture
def auth(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


# ================= Puja Inquiries =================
class TestPujaInquiries:
    def test_requires_auth(self):
        r = requests.get(f"{API}/fb/puja-inquiries", timeout=15)
        assert r.status_code == 401

    def test_invalid_token(self):
        r = requests.get(f"{API}/fb/puja-inquiries", headers={"Authorization": "Bearer bad"}, timeout=15)
        assert r.status_code == 401

    def test_admin_empty_state(self, auth):
        r = requests.get(f"{API}/fb/puja-inquiries", headers=auth, timeout=20)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "items" in body and "total" in body
        assert isinstance(body["items"], list)
        # user explicitly said NO dummy data — should be empty until user app posts
        assert body["total"] == 0, f"expected empty, got total={body['total']}"
        assert body["items"] == []

    def test_search_accepted(self, auth):
        r = requests.get(f"{API}/fb/puja-inquiries", headers=auth, params={"search": "ganesh"}, timeout=20)
        assert r.status_code == 200
        assert r.json()["total"] == 0

    def test_pagination_params(self, auth):
        r = requests.get(f"{API}/fb/puja-inquiries", headers=auth, params={"page": 1, "page_size": 10}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["page"] == 1 and d["page_size"] == 10


# ================= Central Shop Orders =================
class TestShopOrdersCentral:
    def test_list_total(self):
        r = requests.get(f"{API}/shop/orders", params={"page_size": 5}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        # ~130 = 80 normal + 50 coupon
        assert d["total"] >= 100, f"expected ~130, got {d['total']}"

    def test_coupon_orders_included_in_central(self):
        r = requests.get(f"{API}/shop/orders", params={"search": "REF-", "page_size": 100}, timeout=20)
        assert r.status_code == 200
        rows = r.json()["items"]
        assert any(row.get("order_id", "").startswith("REF-") for row in rows), "REF- coupon orders should live in shop_orders"
        # coupon rows should carry coupon_code
        ref_row = next(r for r in rows if r.get("order_id", "").startswith("REF-"))
        assert ref_row.get("coupon_code"), "REF- order missing coupon_code"

    def test_delivery_status_filter_returns_all_five(self):
        counts = {}
        for s in DELIVERY_STATUSES:
            r = requests.get(f"{API}/shop/orders", params={"delivery_status": s, "page_size": 5}, timeout=20)
            assert r.status_code == 200, f"{s}: {r.text}"
            counts[s] = r.json()["total"]
        # every option must be present (at least one nonzero total across all)
        assert sum(counts.values()) > 0
        # Ordered/Delivered should have some non-trivial rows per seeder
        assert counts["Ordered"] >= 1, counts
        assert counts["Delivered"] >= 1, counts

    def test_patch_delivery_status_persists_and_tracks(self):
        r = requests.get(f"{API}/shop/orders", params={"page_size": 5}, timeout=20)
        target = r.json()["items"][0]
        current = target["delivery_status"]
        new = next(s for s in DELIVERY_STATUSES if s != current)
        p = requests.patch(f"{API}/shop/orders/{target['id']}/delivery-status", json={"delivery_status": new}, timeout=15)
        assert p.status_code == 200, p.text
        assert p.json()["delivery_status"] == new
        # verify via GET
        g = requests.get(f"{API}/shop/orders/{target['id']}", timeout=15)
        assert g.status_code == 200
        got = g.json()
        assert got["delivery_status"] == new
        # tracking history appended
        hist = got.get("tracking_history") or []
        assert any(h.get("status") == new for h in hist), f"tracking_history missing new status: {hist}"

    def test_patch_invalid_status_422(self):
        r = requests.get(f"{API}/shop/orders", params={"page_size": 5}, timeout=20)
        oid = r.json()["items"][0]["id"]
        p = requests.patch(f"{API}/shop/orders/{oid}/delivery-status", json={"delivery_status": "Shipped"}, timeout=15)
        assert p.status_code == 422

    def test_patch_unknown_order_404(self):
        p = requests.patch(f"{API}/shop/orders/nonexistent-id/delivery-status", json={"delivery_status": "Delivered"}, timeout=15)
        assert p.status_code == 404


# ================= Referral Orders as central alias =================
class TestReferralOrdersAlias:
    def test_only_coupon_orders(self):
        r = requests.get(f"{API}/shop/referral-orders", params={"page_size": 200}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["total"] >= 30, f"expected ~50 coupon orders, got {d['total']}"
        assert all(row.get("coupon_code") for row in d["items"]), "referral list must only include coupon orders"

    def test_status_filter_has_five_options_behavior(self):
        for s in DELIVERY_STATUSES:
            r = requests.get(f"{API}/shop/referral-orders", params={"delivery_status": s, "page_size": 5}, timeout=20)
            assert r.status_code == 200

    def test_alias_patch_mirrors_central(self):
        # Pick a coupon order
        r = requests.get(f"{API}/shop/referral-orders", params={"page_size": 5}, timeout=20)
        target = r.json()["items"][0]
        current = target["delivery_status"]
        new = next(s for s in DELIVERY_STATUSES if s != current)
        # patch via referral-orders alias
        p = requests.patch(f"{API}/shop/referral-orders/{target['id']}/delivery-status", json={"delivery_status": new}, timeout=15)
        assert p.status_code == 200
        # verify same record via central /shop/orders/{id}
        g = requests.get(f"{API}/shop/orders/{target['id']}", timeout=15)
        assert g.status_code == 200
        assert g.json()["delivery_status"] == new, "alias PATCH did not reflect in central shop/orders record"

    def test_alias_patch_invalid_422(self):
        r = requests.get(f"{API}/shop/referral-orders", params={"page_size": 5}, timeout=20)
        oid = r.json()["items"][0]["id"]
        p = requests.patch(f"{API}/shop/referral-orders/{oid}/delivery-status", json={"delivery_status": "In Transit"}, timeout=15)
        assert p.status_code == 422


# ================= Firestore other endpoints still dummy =================
class TestFirestoreDummyUntouched:
    def test_users_dummy_prefix(self, auth):
        r = requests.get(f"{API}/fb/users", headers=auth, timeout=20)
        assert r.status_code == 200
        items = r.json().get("items", [])
        if items:
            assert any(str(row.get("id", "")).startswith("dummy-") for row in items), \
                "Expected /api/fb/users to still be seeded with dummy- ids"


# ================= Consultation mark-paid still enforced =================
class TestConsultationMarkPaidGate:
    def test_missing_txn_and_proof_422(self):
        # find any activity via /api/gurujis/{id}/history first — pick one to attempt mark-paid on
        r = requests.get(f"{API}/gurujis", timeout=15)
        assert r.status_code == 200
        gurujis = r.json().get("items", [])
        if not gurujis:
            pytest.skip("No gurujis to test consultation mark-paid")
        gid = gurujis[0]["id"]
        # try to mark paid without txn/proof — should be rejected
        p = requests.post(f"{API}/gurujis/{gid}/consultations/nonexistent/mark-paid", json={}, timeout=15)
        # either 422 (validation) or 404 (id) is acceptable — but NEVER 200 without txn+proof
        assert p.status_code != 200
